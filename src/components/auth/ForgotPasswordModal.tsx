import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  MessageCircle,
  Phone,
  X,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import { sanitizePhone } from '../../lib/phoneAuth';
import type { BilingualMessage } from '../../types';

interface ForgotPasswordModalProps {
  initialPhone: string;
  onClose: () => void;
  onSuccess: (sanitizedPhone: string) => void;
}

const WHATSAPP_NUMBER =
  (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined)?.replace(/\D/g, '') ||
  '201040015114';

export function ForgotPasswordModal({
  initialPhone,
  onClose,
  onSuccess,
}: ForgotPasswordModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [phone, setPhone] = useState(initialPhone);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<BilingualMessage | null>(null);

  const handleOpenWhatsApp = () => {
    setError(null);
    const digits = sanitizePhone(phone);
    if (digits.length < 10) {
      setError({
        ar: 'اكتب رقم موبايل صحيح الأول',
        en: 'Enter a valid phone number first',
      });
      return;
    }

    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('كود Carz')}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    setStep(2);
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const digits = sanitizePhone(phone);
    if (digits.length < 10) {
      setError({ ar: 'رقم الموبايل غير صحيح', en: 'Invalid phone number' });
      return;
    }

    if (otp.trim().length < 6) {
      setError({
        ar: 'اكتب الكود المكون من 6 أرقام من الواتساب',
        en: 'Enter the 6-digit WhatsApp code',
      });
      return;
    }

    if (newPassword.length < 6) {
      setError({
        ar: 'كلمة السر الجديدة لازم تكون 6 حروف أو أرقام على الأقل',
        en: 'New password must be at least 6 characters',
      });
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: digits,
          otp: otp.trim(),
          newPassword,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };

      if (!response.ok || !data.success) {
        setError({
          ar: data.error || 'الكود غير صحيح أو انتهت صلاحيته',
          en: 'Verification failed — check code and retry',
        });
        return;
      }

      onSuccess(digits);
    } catch (err) {
      console.error('[Carz] Reset password request error:', err);
      setError({
        ar: 'حصلت مشكلة في الاتصال، جرب تاني',
        en: 'Network error — please try again',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reset Password via WhatsApp OTP"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center pt-[env(safe-area-inset-top)] sm:p-4"
    >
      <div className="bg-[#141923] border border-[#263042] rounded-t-3xl sm:rounded-2xl w-full max-w-md p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 flex flex-col gap-4 max-h-full sm:max-h-[90dvh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            {step === 2 && (
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setError(null);
                }}
                aria-label="Back to Step 1"
                className="w-8 h-8 rounded-lg bg-[#0B0E14] border border-[#263042] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <BilingualLabel
              ar="استرجاع كلمة السر"
              en={`Reset Password • Step ${step}/2`}
              size="md"
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-xl bg-[#0B0E14] border border-[#263042] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step 1: Enter phone + open WhatsApp to receive 6-digit OTP */}
        {step === 1 ? (
          <div className="flex flex-col gap-4">
            <p className="text-[13px] text-[#CBD5E1] leading-relaxed">
              اكتب رقم موبايلك المسجل، واضغط على الزرار الأخضر عشان تبعت رسالة واتساب وتستلم كود
              من <span className="ltr-num font-bold text-[#38BDF8]">6</span> أرقام فوراً.
            </p>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="forgot-phone">
                <BilingualLabel ar="رقم الموبايل" en="Phone Number" size="sm" />
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#94A3B8] absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                <input
                  id="forgot-phone"
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="010 1234 5678"
                  className="carz-input ltr-num w-full rounded-xl py-3 pr-10 pl-3.5 text-[16px] font-semibold text-left"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/40 px-3.5 py-2.5"
              >
                <BilingualLabel
                  ar={error.ar}
                  en={error.en}
                  size="xs"
                  arClassName="text-red-300"
                />
              </div>
            )}

            <button
              id="forgot-get-whatsapp-otp-btn"
              type="button"
              onClick={handleOpenWhatsApp}
              className="w-full rounded-xl bg-[#10B981] hover:bg-[#059669] active:scale-[0.985] text-[#052E1F] py-3.5 px-4 flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-[0_10px_24px_-10px_rgba(16,185,129,0.65)]"
            >
              <MessageCircle className="w-5 h-5 shrink-0 stroke-[2.4]" />
              <span className="inline-flex flex-col items-start text-start">
                <span className="text-[15px] font-black leading-tight">
                  ابعت رسالة واتساب لاستلام الكود
                </span>
                <span dir="ltr" className="text-[11px] font-bold opacity-80 leading-tight">
                  Get OTP on WhatsApp
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep(2);
              }}
              className="text-[12px] font-bold text-[#38BDF8] hover:underline self-center py-1 cursor-pointer"
            >
              معايا الكود بالفعل • I already have the code
            </button>
          </div>
        ) : (
          /* Step 2: Enter 6-digit OTP + New Password */
          <form onSubmit={handleResetSubmit} className="flex flex-col gap-4" noValidate>
            <div className="rounded-xl bg-[#0B0E14] border border-[#263042] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <BilingualLabel ar="رقم الموبايل" en="Phone" size="xs" />
              <span className="ltr-num text-[14px] font-extrabold text-[#38BDF8]">
                {sanitizePhone(phone) || phone}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="forgot-otp">
                <BilingualLabel ar="كود الواتساب" en="6-Digit WhatsApp OTP" size="sm" />
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#38BDF8] absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                <input
                  id="forgot-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  dir="ltr"
                  autoFocus
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="carz-input ltr-num w-full rounded-xl py-3 pr-10 pl-3.5 text-[18px] font-black tracking-[0.25em] text-left"
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="forgot-new-password">
                <BilingualLabel ar="كلمة السر الجديدة" en="New Password" size="sm" />
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#94A3B8] absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                <input
                  id="forgot-new-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  dir="ltr"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="carz-input w-full rounded-xl py-3 pr-10 pl-11 text-[16px] font-medium text-left"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 -translate-y-1/2 left-3 text-[#94A3B8] hover:text-white p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/40 px-3.5 py-2.5"
              >
                <BilingualLabel
                  ar={error.ar}
                  en={error.en}
                  size="xs"
                  arClassName="text-red-300"
                />
              </div>
            )}

            <button
              id="forgot-reset-submit-btn"
              type="submit"
              disabled={submitting}
              className="carz-btn-primary w-full rounded-xl py-3.5 px-4 flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-5 h-5 animate-spin text-white" />}
              <BilingualLabel
                ar="تأكيد وتغيير كلمة السر"
                en="Reset Password"
                size="md"
                align="center"
                enClassName="text-white/80"
              />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
