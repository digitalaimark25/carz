import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getAdminAuth, getAdminDb, sanitizeEgyptianPhone } from './_firebaseAdmin.js';

const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
const PIN_REGEX = /^\d{4}$/;

function computePinHash(localPhone: string, recoveryPin: string): string {
  return crypto
    .createHash('sha256')
    .update(`${localPhone}:${recoveryPin}`)
    .digest('hex');
}

function hashesMatch(expectedHex: string, actualHex: string): boolean {
  const a = Buffer.from(expectedHex, 'utf8');
  const b = Buffer.from(actualHex, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body ?? {});
    if (typeof body !== 'object' || body === null) {
      return res.status(400).json({
        error: 'بيانات غير صالحة',
        message: 'Invalid request payload.',
      });
    }

    const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const recoveryPin = typeof body.recoveryPin === 'string' ? body.recoveryPin.trim() : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (rawPhone.length > 30) {
      return res.status(400).json({
        error: 'رقم الموبايل غير صحيح',
        message: 'Invalid phone number.',
      });
    }

    const localPhone = sanitizeEgyptianPhone(rawPhone);
    if (localPhone.length < 10 || localPhone.length > 15) {
      return res.status(400).json({
        error: 'رقم الموبايل غير صحيح',
        message: 'Invalid phone number.',
      });
    }

    if (!PIN_REGEX.test(recoveryPin)) {
      return res.status(400).json({
        error: 'رمز الاسترداد لازم يكون 4 أرقام',
        message: 'Recovery PIN must be exactly 4 digits.',
      });
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({
        error: 'كلمة السر لازم تكون بين 6 و 128 حرف أو رقم',
        message: 'Password must be between 6 and 128 characters.',
      });
    }

    const db = getAdminDb();
    const auth = getAdminAuth();

    // Generic invalid credentials error to avoid leaking whether a phone number is registered
    const genericAuthError = {
      code: 'INVALID_CREDENTIALS',
      error: 'رقم الموبايل أو رمز الاسترداد غير صحيح',
      message: 'Invalid phone number or Recovery PIN.',
    };

    // Look up user in Firestore `users` by document ID `localPhone` first,
    // then fallback to `.where('phone', 'in', [localPhone, '+2' + localPhone])`.
    let userDocSnap = await db.collection('users').doc(localPhone).get();

    if (!userDocSnap.exists) {
      const querySnap = await db
        .collection('users')
        .where('phone', 'in', [localPhone, `+2${localPhone}`])
        .limit(1)
        .get();

      if (!querySnap.empty) {
        userDocSnap = querySnap.docs[0];
      }
    }

    if (!userDocSnap.exists) {
      return res.status(401).json(genericAuthError);
    }

    const userRef = userDocSnap.ref;
    const data = userDocSnap.data() ?? {};

    // Brute-force lockout check
    const pinLockedUntil =
      typeof data.pinLockedUntil === 'number' ? data.pinLockedUntil : null;
    if (pinLockedUntil && pinLockedUntil > Date.now()) {
      return res.status(429).json({
        code: 'PIN_LOCKED',
        error: 'محاولات كتير غلط. جرب تاني بعد 15 دقيقة أو تواصل مع الإدارة.',
        message: 'Too many incorrect PIN attempts. Try again in 15 minutes or contact Admin.',
      });
    }

    // Legacy accounts without a Recovery PIN
    const storedHash =
      typeof data.recoveryPinHash === 'string' ? data.recoveryPinHash.trim() : '';
    if (!storedHash) {
      return res.status(400).json({
        code: 'NO_PIN_SET',
        error: 'الحساب ده ملهوش رمز استرداد. تواصل مع الإدارة على واتساب.',
        message: 'This account does not have a Recovery PIN. Please contact Admin on WhatsApp.',
      });
    }

    // Verify salted SHA-256 hash using timing-safe comparison
    const computedHash = computePinHash(localPhone, recoveryPin);
    if (!hashesMatch(storedHash, computedHash)) {
      const currentAttempts = typeof data.pinAttempts === 'number' ? data.pinAttempts : 0;
      const nextAttempts = currentAttempts + 1;
      const updates: Record<string, unknown> = { pinAttempts: nextAttempts };

      if (nextAttempts >= MAX_PIN_ATTEMPTS) {
        updates.pinLockedUntil = Date.now() + LOCKOUT_MS;
      }

      await userRef.update(updates);

      return res.status(401).json(genericAuthError);
    }

    // PIN matches: reset lockout fields and update Firebase Auth password
    await userRef.update({
      pinAttempts: 0,
      pinLockedUntil: null,
    });

    const email = `${localPhone}@carz.app`;
    let uid = typeof data.uid === 'string' && data.uid ? data.uid : '';
    if (!uid) {
      const authUser = await auth.getUserByEmail(email);
      uid = authUser.uid;
    }

    await auth.updateUser(uid, { password: newPassword });

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('[Carz Reset Password] Error:', error);
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';

    if (code === 'auth/user-not-found') {
      return res.status(401).json({
        code: 'INVALID_CREDENTIALS',
        error: 'رقم الموبايل أو رمز الاسترداد غير صحيح',
        message: 'Invalid phone number or Recovery PIN.',
      });
    }

    return res.status(500).json({
      error: 'حصلت مشكلة في تغيير كلمة المرور، جرب تاني',
      message: 'Failed to reset password. Please try again.',
    });
  }
}
