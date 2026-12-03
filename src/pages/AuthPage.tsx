import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Car,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  MapPin,
  Phone,
  User,
} from 'lucide-react';
import { ForgotPasswordModal } from '../components/auth/ForgotPasswordModal';
import { BilingualLabel } from '../components/BilingualLabel';
import { mapFirebaseAuthError, useAuth } from '../context/useAuth';
import { sanitizePhone } from '../lib/phoneAuth';
import { CARZ_STORE } from '../lib/storeInfo';
import type { BilingualMessage } from '../types';

type AuthMode = 'signin' | 'signup';
const RECOVERY_PIN_REGEX = /^\d{4}$/;

export function AuthPage() {
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [carInfo, setCarInfo] = useState('');
  const [password, setPassword] = useState('');
  const [recoveryPin, setRecoveryPin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<BilingualMessage | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [successToast, setSuccessToast] = useState<BilingualMessage | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const digits = sanitizePhone(phone);
    if (digits.length < 10) {
      setError({
        ar: 'اكتب رقم موبايل صحيح (11 رقم)',
        en: 'Please enter a valid phone number',
      });
      return;
    }

    if (password.length < 6) {
      setError({
        ar: 'كلمة السر لازم تكون 6 حروف أو أرقام على الأقل',
        en: 'Password must be at least 6 characters',
      });
      return;
    }

    if (mode === 'signup') {
      if (!fullName.trim()) {
        setError({
          ar: 'اكتب اسمك عشان نكمل التسجيل',
          en: 'Please enter your name',
        });
        return;
      }
      if (!carInfo.trim()) {
        setError({
          ar: 'اكتب نوع ولون عربيتك',
          en: 'Please enter your car brand and color',
        });
        return;
      }
      if (!RECOVERY_PIN_REGEX.test(recoveryPin)) {
        setError({
          ar: 'رمز الاسترداد لازم يكون 4 أرقام بالضبط',
          en: 'Recovery PIN must be exactly 4 digits',
        });
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signIn(digits, password);
      } else {
        await signUp({
          fullName: fullName.trim(),
          phone: digits,
          carInfo: carInfo.trim(),
          password,
          recoveryPin,
        });
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="app-viewport bg-[#0B0E14] text-white app-scroll">
      <div className="min-h-full w-full flex flex-col items-center justify-start sm:justify-center px-4 pt-safe-page pb-safe-page">
      <div className="w-full max-w-md flex flex-col gap-5 sm:gap-6">
        {/* Brand Logo Hero (~84px height) */}
        <header className="flex flex-col items-center text-center pt-1">
          <div className="relative flex items-center justify-center mb-3">
            <img
              src="/logo.png"
              alt="Carz Logo"
              className="h-[84px] w-auto object-contain select-none"
            />
          </div>
          <h1 className="sr-only">Carz — كارز لغسيل السيارات مصر الجديدة</h1>
          <BilingualLabel
            ar="عربيتك بترجع جديدة في كارز"
            en="Heliopolis Express Car Wash"
            size="md"
            align="center"
          />
        </header>

        {/* Auth Card */}
        <section className="carz-card rounded-2xl p-5 sm:p-6">
          {/* Login / Sign Up Segmented Toggle */}
          <div
            role="tablist"
            aria-label="Authentication Mode"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0B0E14] border border-[#263042] mb-6"
          >
            <button
              id="auth-tab-signin"
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              onClick={() => switchMode('signin')}
              className={`rounded-lg py-2.5 px-3 transition-all flex items-center justify-center cursor-pointer ${
                mode === 'signin'
                  ? 'bg-[#141923] border border-[#263042] shadow-sm'
                  : 'border border-transparent opacity-65 hover:opacity-90'
              }`}
            >
              <BilingualLabel
                ar="تسجيل الدخول"
                en="Sign In"
                size="sm"
                align="center"
                arClassName={mode === 'signin' ? 'text-white' : 'text-[#94A3B8]'}
              />
            </button>

            <button
              id="auth-tab-signup"
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`rounded-lg py-2.5 px-3 transition-all flex items-center justify-center cursor-pointer ${
                mode === 'signup'
                  ? 'bg-[#141923] border border-[#263042] shadow-sm'
                  : 'border border-transparent opacity-65 hover:opacity-90'
              }`}
            >
              <BilingualLabel
                ar="حساب جديد"
                en="Sign Up"
                size="sm"
                align="center"
                arClassName={mode === 'signup' ? 'text-white' : 'text-[#94A3B8]'}
              />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            {/* Sign Up Only: Name */}
            {mode === 'signup' && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="auth-name" className="px-0.5">
                  <BilingualLabel ar="الاسم" en="Name" size="sm" />
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#94A3B8] absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="مثال: أحمد طارق"
                    className="carz-input w-full rounded-xl py-3 pr-10 pl-3.5 text-[16px] font-medium"
                    required
                  />
                </div>
              </div>
            )}

            {/* Shared: Phone Number */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="auth-phone" className="px-0.5">
                <BilingualLabel ar="رقم الموبايل" en="Phone Number" size="sm" />
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#94A3B8] absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                <input
                  id="auth-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="010 1234 5678"
                  className="carz-input ltr-num w-full rounded-xl py-3 pr-10 pl-3.5 text-[16px] font-semibold text-left"
                  required
                />
              </div>
            </div>

            {/* Sign Up Only: Car Brand & Color */}
            {mode === 'signup' && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="auth-car" className="px-0.5">
                  <BilingualLabel ar="نوع ولون العربية" en="Car & Color" size="sm" />
                </label>
                <div className="relative">
                  <Car className="w-4 h-4 text-[#94A3B8] absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                  <input
                    id="auth-car"
                    type="text"
                    value={carInfo}
                    onChange={(e) => setCarInfo(e.target.value)}
                    placeholder="مثال: كيا سيراتو أبيض"
                    className="carz-input w-full rounded-xl py-3 pr-10 pl-3.5 text-[16px] font-medium"
                    required
                  />
                </div>
              </div>
            )}

            {/* Shared: Password */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="auth-password" className="px-0.5">
                <BilingualLabel ar="كلمة السر" en="Password" size="sm" />
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#94A3B8] absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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

              {mode === 'signin' && (
                <button
                  id="auth-forgot-password-btn"
                  type="button"
                  onClick={() => {
                    setError(null);
                    setForgotOpen(true);
                  }}
                  className="self-end mt-1 px-1 py-0.5 text-end hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <BilingualLabel
                    ar="نسيت كلمة السر؟"
                    en="Forgot Password?"
                    size="xs"
                    align="end"
                    arClassName="text-[#38BDF8]"
                    enClassName="text-[#94A3B8]/70"
                  />
                </button>
              )}
            </div>

            {/* Sign Up Only: 4-Digit Recovery PIN */}
            {mode === 'signup' && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="auth-recovery-pin" className="px-0.5">
                  <BilingualLabel
                    ar="رمز الاسترداد (4 أرقام)"
                    en="Recovery PIN (4 digits)"
                    size="sm"
                  />
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#38BDF8] absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                  <input
                    id="auth-recovery-pin"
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
                <p className="text-[11px] font-medium text-[#94A3B8] leading-snug px-0.5">
                  احفظ هذا الرمز المكون من 4 أرقام لاستعادة كلمة المرور عند نسيانها
                  <span dir="ltr" className="block text-[10px] text-[#94A3B8]/70 mt-0.5">
                    Remember this 4-digit PIN to reset your password anytime
                  </span>
                </p>
              </div>
            )}

            {/* Password Reset Success Toast */}
            {successToast && (
              <div
                role="status"
                className="rounded-xl bg-[#10B981]/12 border border-[#10B981]/45 px-3.5 py-2.5 flex items-center gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                <BilingualLabel
                  ar={successToast.ar}
                  en={successToast.en}
                  size="xs"
                  arClassName="text-[#10B981]"
                  enClassName="text-emerald-200/80"
                />
              </div>
            )}

            {/* Error Alert */}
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

            {/* Primary CTA Button (#DC2626 -> #B91C1C) */}
            <button
              id="auth-submit-btn"
              type="submit"
              disabled={submitting}
              className="carz-btn-primary w-full rounded-xl py-3.5 px-4 mt-1 flex items-center justify-center gap-2.5 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-5 h-5 animate-spin text-white" />
              ) : null}
              <BilingualLabel
                ar={mode === 'signin' ? 'تسجيل الدخول' : 'إنشاء الحساب'}
                en={mode === 'signin' ? 'Sign In' : 'Create Account'}
                size="md"
                align="center"
                enClassName="text-white/80"
              />
            </button>
          </form>
        </section>

        {/* Branch Details Footer */}
        <footer className="carz-card rounded-2xl px-4 py-3.5 flex flex-col gap-2.5">
          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-[#DC2626] shrink-0 mt-1" />
            <BilingualLabel
              ar="34 شارع الحجاز، مصر الجديدة (بجوار الميريلاند)"
              en="34 El Hegaz St, Heliopolis (near Merryland), Cairo"
              size="xs"
            />
          </div>

          <div className="h-px bg-[#263042]/70" />

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <div className="flex flex-col">
                <span className="text-[13px] font-bold text-white leading-tight">
                  يومياً <span className="ltr-num font-bold">{CARZ_STORE.hoursCompact}</span>
                </span>
                <span dir="ltr" className="text-[11px] text-[#94A3B8]/70 leading-tight">
                  Open Daily {CARZ_STORE.hoursCompact}
                </span>
              </div>
            </div>

            <a
              href={CARZ_STORE.phoneHref}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B0E14] border border-[#263042] hover:border-[#38BDF8]/50 px-2.5 py-1.5 transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span className="ltr-num text-[12px] font-bold text-white">
                {CARZ_STORE.phoneDisplay}
              </span>
            </a>
          </div>
        </footer>
      </div>
      </div>

      {forgotOpen && (
        <ForgotPasswordModal
          initialPhone={phone}
          onClose={() => setForgotOpen(false)}
          onSuccess={(sanitizedPhone) => {
            setForgotOpen(false);
            setMode('signin');
            setPhone(sanitizedPhone);
            setPassword('');
            setError(null);
            setSuccessToast({
              ar: 'تم تغيير كلمة السر بنجاح',
              en: 'Password reset successfully — sign in now',
            });
          }}
        />
      )}
    </div>
  );
}
