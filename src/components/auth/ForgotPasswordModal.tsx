import { useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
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

// Replace with Carz's official Admin WhatsApp number (international format, digits only, e.g. '201040015114')
const ADMIN_WHATSAPP_NUMBER = '201000000000';

const PIN_REGEX = /^\d{4}$/;

interface ForgotPasswordModalProps {
  initialPhone: string;
  onClose: () => void;
  onSuccess: (sanitizedPhone: string) => void;
}

export function ForgotPasswordModal({
  initialPhone,
  onClose,
  onSuccess,
}: ForgotPasswordModalProps) {
  const [phone, setPhone] = useState(initialPhone);
  const [recoveryPin, setRecoveryPin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<BilingualMessage | null>(null);

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const digits = sanitizePhone(phone);
    if (digits.length < 10) {
      setError({
        ar: 'اكتب رقم موبايل صحيح (11 رقم)',
        en: 'Enter a valid phone number',
      });
      return;
    }

    if (!PIN_REGEX.test(recoveryPin)) {
      setError({
        ar: 'رمز الاسترداد لازم يكون 4 أرقام بالضبط',
        en: 'Recovery PIN must be exactly 4 digits',
      });
      return;
    }

    if (newPassword.length < 6) {
      setError({
        ar: 'كلمة المرور الجديدة لازم تكون 6 حروف أو أرقام على الأقل',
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
          recoveryPin,
          newPassword,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        code?: string;
        error?: string;
        message?: string;
      };

      if (!response.ok || !data.success) {
        if (data.code === 'NO_PIN_SET') {
          setError({
            ar: 'الحساب ده ملهوش رمز استرداد. تواصل مع الإدارة على واتساب بالأسفل.',
            en: data.message || 'This account does not have a Recovery PIN. Please contact Admin on WhatsApp.',
          });
        } else if (response.status === 429 || data.code === 'PIN_LOCKED') {
          setError({
            ar: 'محاولات كتير غلط. جرب تاني بعد 15 دقيقة أو تواصل مع الإدارة.',
            en: data.message || 'Too many incorrect PIN attempts. Try again in 15 minutes or contact Admin.',
          });
        } else {
          setError({
            ar: data.error || 'رمز الاسترداد غير صحيح',
            en: data.message || 'Incorrect Recovery PIN',
          });
        }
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

  const handleContactAdmin = () => {
    const cleanPhone = sanitizePhone(phone) || phone.trim();
    const message = `مرحباً إدارة Carz، أحتاج مساعدة في استعادة كلمة المرور لحسابي رقم: ${cleanPhone || ''}`;
    const waUrl = `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reset Password"
      className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center pt-[env(safe-area-inset-top)] sm:p-4"
    >
      <div className="bg-[#141923] border border-[#263042] rounded-t-3xl sm:rounded-2xl w-full max-w-md max-h-[85dvh] flex flex-col overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="shrink-0 px-5 pt-4 pb-3 border-b border-[#263042]/70 flex items-center justify-between gap-2">
          <BilingualLabel ar="استعادة كلمة المرور" en="Reset Password" size="md" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-xl bg-[#0B0E14] border border-[#263042] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 app-scroll px-5 py-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 flex flex-col gap-4">

        {/* Primary Self-Service Form */}
        <form onSubmit={handleResetSubmit} className="flex flex-col gap-3.5" noValidate>
          {/* Phone Number */}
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
                required
              />
            </div>
          </div>

          {/* 4-Digit Recovery PIN */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="forgot-pin">
              <BilingualLabel
                ar="رمز الاسترداد (4 أرقام)"
                en="Recovery PIN (4 digits)"
                size="sm"
              />
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#38BDF8] absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
              <input
                id="forgot-pin"
                type="password"
                inputMode="numeric"
                maxLength={4}
                pattern="\d{4}"
                dir="ltr"
                value={recoveryPin}
                onChange={(e) =>
                  setRecoveryPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                }
                placeholder="••••"
                className="carz-input ltr-num w-full rounded-xl py-3 pr-10 pl-3.5 text-[18px] font-black tracking-[0.35em] text-left"
                required
              />
            </div>
          </div>

          {/* New Password */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="forgot-new-password">
              <BilingualLabel ar="كلمة المرور الجديدة" en="New Password" size="sm" />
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
                enClassName="text-red-200/75"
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
              ar="تغيير كلمة المرور"
              en="Reset Password"
              size="md"
              align="center"
              enClassName="text-white/80"
            />
          </button>
        </form>

        {/* Secondary Admin WhatsApp Fallback (always visible) */}
        <div className="pt-2 border-t border-[#263042] flex flex-col gap-2.5">
          <div className="text-center">
            <BilingualLabel
              ar="لا تزال تواجه مشكلة أو نسيت الرمز؟"
              en="Still having issues or forgot your PIN?"
              size="xs"
              align="center"
              arClassName="text-[#CBD5E1]"
            />
          </div>

          <button
            id="forgot-contact-admin-btn"
            type="button"
            onClick={handleContactAdmin}
            className="w-full rounded-xl bg-[#10B981]/12 border border-[#10B981]/45 hover:bg-[#10B981]/20 py-3 px-4 flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <MessageCircle className="w-5 h-5 text-[#10B981] shrink-0" />
            <BilingualLabel
              ar="تواصل مع الإدارة"
              en="Contact Admin"
              size="sm"
              align="center"
              arClassName="text-[#10B981]"
              enClassName="text-emerald-200/80"
            />
          </button>
        </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
