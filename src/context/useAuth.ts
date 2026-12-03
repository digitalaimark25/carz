import { createContext, useContext } from 'react';
import type { User } from 'firebase/auth';
import type { BilingualMessage, UserProfile } from '../types';

export interface SignUpInput {
  fullName: string;
  phone: string;
  carInfo: string;
  password: string;
  recoveryPin: string;
}

export interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: (phone: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}

export function mapFirebaseAuthError(error: unknown): BilingualMessage {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        ar: 'رقم الموبايل أو كلمة السر غلط، جرب تاني',
        en: 'Invalid phone number or password',
      };
    case 'auth/email-already-in-use':
      return {
        ar: 'رقم الموبايل ده متسجل قبل كده، جرب تسجل دخول',
        en: 'Phone number already registered — try signing in',
      };
    case 'auth/weak-password':
      return {
        ar: 'كلمة السر لازم تكون 6 حروف أو أرقام على الأقل',
        en: 'Password must be at least 6 characters',
      };
    case 'auth/too-many-requests':
      return {
        ar: 'محاولات كتير، استنى شوية وجرب تاني',
        en: 'Too many attempts — please wait a moment',
      };
    case 'auth/network-request-failed':
      return {
        ar: 'مفيش اتصال بالإنترنت، اتأكد من الشبكة',
        en: 'Network error — check your connection',
      };
    default:
      return {
        ar: 'حصلت مشكلة، جرب تاني كمان شوية',
        en: 'Something went wrong — please try again',
      };
  }
}
