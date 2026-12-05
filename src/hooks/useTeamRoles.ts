import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { UserRole } from '../types';

export interface ManagedUser {
  docId: string;
  uid: string;
  fullName: string;
  phone: string;
  carInfo: string;
  role: UserRole;
}

export type AssignableRole = 'staff' | 'cafe_staff' | 'customer';

function normalizeRole(raw: unknown): UserRole {
  if (
    raw === 'owner' ||
    raw === 'staff' ||
    raw === 'cafe_staff' ||
    raw === 'admin'
  ) {
    return raw;
  }
  return 'customer';
}

function mapDocToManagedUser(docId: string, data: DocumentData): ManagedUser {
  return {
    docId,
    uid: String(data.uid ?? docId),
    fullName: String(data.full_name ?? 'مستخدم كارز').trim() || 'مستخدم كارز',
    phone: String(data.phone ?? docId).trim(),
    carInfo: String(data.car_info ?? '').trim(),
    role: normalizeRole(data.role),
  };
}

/**
 * Live Firestore listener on all registered `users` for Owner Team & Role Management.
 */
export function useTeamRoles(enabled = true) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const unsubscribe = onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => mapDocToManagedUser(d.id, d.data()))
          .sort((a, b) => a.fullName.localeCompare(b.fullName, 'ar'));
        setUsers(list);
        setLoaded(true);
      },
      (err) => {
        console.warn('[Carz Team] Users listener error:', err);
        setLoaded(true);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  const washStaff = useMemo(
    () => users.filter((u) => u.role === 'staff' || u.role === 'admin'),
    [users]
  );

  const cafeStaff = useMemo(
    () => users.filter((u) => u.role === 'cafe_staff'),
    [users]
  );

  return {
    users,
    washStaff,
    cafeStaff,
    activeTeamCount: washStaff.length + cafeStaff.length,
    loading: enabled && !loaded,
  };
}

/**
 * Updates a non-owner user's role in Firestore `users/{docId}`.
 * Bonus: when assigning 'staff' or 'cafe_staff', ensures a `payroll` profile doc exists.
 */
export async function assignUserRole(
  target: ManagedUser,
  nextRole: AssignableRole
): Promise<void> {
  if (target.role === 'owner') {
    throw new Error('CANNOT_MODIFY_OWNER');
  }

  await updateDoc(doc(db, 'users', target.docId), {
    role: nextRole,
    updatedAt: serverTimestamp(),
  });

  if (nextRole === 'staff' || nextRole === 'cafe_staff') {
    const payrollRef = doc(db, 'payroll', target.docId);
    const existing = await getDoc(payrollRef);
    if (!existing.exists()) {
      await setDoc(payrollRef, {
        staffId: target.docId,
        name: target.fullName,
        phone: target.phone,
        baseSalary: 0,
        entries: [],
        archives: [],
        isOfflineWorker: false,
        updatedAt: serverTimestamp(),
      });
    }
  }
}
