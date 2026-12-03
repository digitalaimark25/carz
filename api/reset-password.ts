import type { VercelRequest, VercelResponse } from '@vercel/node';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminAuth, getAdminDb, sanitizeEgyptianPhone } from './_firebaseAdmin.js';

const MAX_ATTEMPTS = 5;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body ?? {});
    const rawPhone = String(body.phone ?? '');
    const rawOtp = String(body.otp ?? '').trim();
    const newPassword = String(body.newPassword ?? '');

    if (newPassword.length < 6) {
      return res.status(400).json({
        error: 'كلمة السر لازم تكون 6 حروف أو أرقام على الأقل',
      });
    }

    const phone = sanitizeEgyptianPhone(rawPhone);
    if (phone.length < 10) {
      return res.status(400).json({
        error: 'رقم الموبايل غير صحيح',
      });
    }

    if (!rawOtp) {
      return res.status(400).json({
        error: 'اكتب كود الواتساب الأول',
      });
    }

    const db = getAdminDb();
    const auth = getAdminAuth();
    const otpRef = db.collection('password_otps').doc(phone);
    const otpSnap = await otpRef.get();

    if (!otpSnap.exists) {
      return res.status(400).json({
        error: 'مفيش كود نشط للرقم ده، ابعت رسالة واتساب عشان تستلم كود جديد',
      });
    }

    const data = otpSnap.data() ?? {};
    const expiresAt = Number(data.expires_at ?? 0);
    const attempts = Number(data.attempts ?? 0);
    const storedCode = String(data.code ?? '');

    if (Date.now() >= expiresAt) {
      await otpRef.delete().catch(() => undefined);
      return res.status(400).json({
        error: 'الكود انتهت صلاحيته، اطلب كود جديد على الواتساب',
      });
    }

    if (attempts >= MAX_ATTEMPTS) {
      return res.status(400).json({
        error: 'عدد المحاولات خلص، اطلب كود جديد على الواتساب',
      });
    }

    if (storedCode !== rawOtp) {
      await otpRef.update({
        attempts: FieldValue.increment(1),
      });
      return res.status(400).json({ error: 'الكود غير صحيح' });
    }

    const email = `${phone}@carz.app`;
    const user = await auth.getUserByEmail(email);
    await auth.updateUser(user.uid, { password: newPassword });

    await otpRef.delete().catch(() => undefined);

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('[Carz Reset Password] Error:', error);
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';

    if (code === 'auth/user-not-found') {
      return res.status(404).json({
        error: 'الرقم ده مش مسجل في Carz',
      });
    }

    return res.status(500).json({
      error: 'حصلت مشكلة في تغيير كلمة السر، جرب تاني',
    });
  }
}
