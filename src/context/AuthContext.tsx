import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import {
  authEmailToPhone,
  hashRecoveryPin,
  phoneToAuthEmail,
  sanitizePhone,
} from '../lib/phoneAuth';
import { ensureServicesSeeded } from '../lib/seedServices';
import type { UserProfile } from '../types';
import { AuthContext, type SignUpInput } from './useAuth';

const PROFILE_CACHE_PREFIX = 'carz_profile_v1_';

function readCachedProfile(uid: string): UserProfile | null {
  try {
    const raw = window.localStorage.getItem(`${PROFILE_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    if (parsed && parsed.uid && parsed.role) return parsed;
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeCachedProfile(uid: string, profile: UserProfile): void {
  try {
    window.localStorage.setItem(
      `${PROFILE_CACHE_PREFIX}${uid}`,
      JSON.stringify({
        uid: profile.uid,
        full_name: profile.full_name,
        phone: profile.phone,
        car_info: profile.car_info,
        stamps: profile.stamps,
        free_washes: profile.free_washes,
        role: profile.role,
        staffSubRole: profile.staffSubRole ?? null,
        subOwnerPermissions: profile.subOwnerPermissions ?? null,
        created_at: null,
      })
    );
  } catch {
    // Ignore storage errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Auto-seed `services` collection on app load if empty
  useEffect(() => {
    void ensureServicesSeeded();
  }, []);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      setUser(firebaseUser);

      if (!firebaseUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      // Immediately hydrate cached profile if available so the app opens right at 1.3s
      const cached = readCachedProfile(firebaseUser.uid);
      if (cached) {
        setProfile(cached);
        setLoading(false);
      }

      // Retry seeding once authenticated in case Firestore rules require auth
      void ensureServicesSeeded();

      const phoneFromEmail = authEmailToPhone(firebaseUser.email);
      if (!phoneFromEmail) {
        setProfile({
          uid: firebaseUser.uid,
          full_name: 'عميل كارز',
          phone: '',
          car_info: '',
          stamps: 0,
          free_washes: 0,
          role: 'customer',
          created_at: null,
        });
        setLoading(false);
        return;
      }

      let migrationAttempted = false;
      const userRef = doc(db, 'users', phoneFromEmail);
      unsubscribeProfile = onSnapshot(
        userRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data();
            const rawSubPerms =
              data.subOwnerPermissions && typeof data.subOwnerPermissions === 'object'
                ? (data.subOwnerPermissions as Record<string, unknown>)
                : null;
            const nextProfile: UserProfile = {
              uid: String(data.uid ?? firebaseUser.uid),
              full_name: String(data.full_name ?? ''),
              phone: String(data.phone ?? phoneFromEmail),
              car_info: String(data.car_info ?? ''),
              stamps: typeof data.stamps === 'number' ? data.stamps : 0,
              free_washes: typeof data.free_washes === 'number' ? data.free_washes : 0,
              role: (data.role as UserProfile['role']) || 'customer',
              staffSubRole:
                data.staffSubRole === 'manager' ||
                data.staffSubRole === 'receptionist' ||
                data.staffSubRole === 'washing_staff'
                  ? data.staffSubRole
                  : null,
              subOwnerPermissions: rawSubPerms
                ? {
                    viewTotalSummary: Boolean(rawSubPerms.viewTotalSummary),
                    viewWashReports: Boolean(rawSubPerms.viewWashReports),
                    viewCafeReports: Boolean(rawSubPerms.viewCafeReports),
                    viewTransactionLog: Boolean(rawSubPerms.viewTransactionLog),
                    viewPayrollSummary: Boolean(rawSubPerms.viewPayrollSummary),
                    viewInventoryValue: Boolean(rawSubPerms.viewInventoryValue),
                  }
                : null,
              created_at: data.created_at ?? null,
            };
            writeCachedProfile(firebaseUser.uid, nextProfile);
            setProfile(nextProfile);
            setLoading(false);
          } else if (!migrationAttempted) {
            migrationAttempted = true;
            // Seamlessly migrate legacy users/{uid} doc -> users/{phoneFromEmail}
            void (async () => {
              try {
                const legacyRef = doc(db, 'users', firebaseUser.uid);
                const legacySnap = await getDoc(legacyRef);
                if (legacySnap.exists()) {
                  const legacyData = legacySnap.data();
                  await setDoc(userRef, {
                    ...legacyData,
                    uid: firebaseUser.uid,
                    phone: phoneFromEmail,
                  });
                  await deleteDoc(legacyRef).catch(() => undefined);
                  return; // onSnapshot will fire immediately with the migrated doc
                }
              } catch (err) {
                console.warn('[Carz] Legacy user doc migration skipped:', err);
              }
              setProfile({
                uid: firebaseUser.uid,
                full_name: 'عميل كارز',
                phone: phoneFromEmail,
                car_info: '',
                stamps: 0,
                free_washes: 0,
                role: 'customer',
                created_at: null,
              });
              setLoading(false);
            })();
          } else {
            setProfile({
              uid: firebaseUser.uid,
              full_name: 'عميل كارز',
              phone: phoneFromEmail,
              car_info: '',
              stamps: 0,
              free_washes: 0,
              role: 'customer',
              created_at: null,
            });
            setLoading(false);
          }
        },
        (err) => {
          console.error('[Carz] Failed listening to user profile:', err);
          setLoading(false);
        }
      );
    });

    return () => {
      if (unsubscribeProfile) unsubscribeProfile();
      unsubscribeAuth();
    };
  }, []);

  const signIn = useCallback(async (phone: string, password: string) => {
    const email = phoneToAuthEmail(phone);
    await signInWithEmailAndPassword(auth, email, password);
  }, []);

  const signUp = useCallback(
    async ({ fullName, phone, carInfo, password, recoveryPin }: SignUpInput) => {
      const sanitizedPhone = sanitizePhone(phone);
      const email = phoneToAuthEmail(sanitizedPhone);
      const recoveryPinHash = await hashRecoveryPin(sanitizedPhone, recoveryPin);

      const credential = await createUserWithEmailAndPassword(auth, email, password);
      const uid = credential.user.uid;

      await setDoc(doc(db, 'users', sanitizedPhone), {
        uid,
        full_name: fullName.trim(),
        phone: sanitizedPhone,
        car_info: carInfo.trim(),
        recoveryPinHash,
        pinAttempts: 0,
        pinLockedUntil: null,
        stamps: 0,
        free_washes: 0,
        role: 'customer',
        created_at: serverTimestamp(),
      });
    },
    []
  );

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
