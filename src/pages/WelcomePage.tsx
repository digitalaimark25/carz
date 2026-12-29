import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Coffee,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Sparkles,
  Truck,
  Zap,
} from 'lucide-react';
import { WELCOME_CONFIG } from '../config/welcomeConfig';
import { useServices } from '../hooks/useServices';
import { getCairoNowParts } from '../lib/storeInfo';
import type { WashService } from '../types';

type WelcomeLang = 'ar' | 'en';

function WelcomeImage({
  src,
  alt,
  variant,
  className = '',
}: {
  src: string;
  alt: string;
  variant: 'hero' | 'lounge';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return variant === 'hero' ? (
      <div
        aria-hidden="true"
        className={`relative w-full h-full overflow-hidden bg-[#090D16] ${className}`}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 22% 28%, rgba(56,189,248,0.22) 0%, rgba(9,13,22,0) 48%), radial-gradient(circle at 80% 35%, rgba(220,38,38,0.24) 0%, rgba(9,13,22,0) 52%), linear-gradient(160deg, #0D1422 0%, #090D16 55%, #0B0E14 100%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(56,189,248,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.8) 1px, transparent 1px)',
            backgroundSize: '42px 42px',
          }}
        />
        <div className="absolute -bottom-24 inset-x-0 h-56 bg-gradient-to-t from-[#0B0E14] via-[#0B0E14]/70 to-transparent" />
      </div>
    ) : (
      <div
        aria-hidden="true"
        className={`relative w-full h-full overflow-hidden flex items-center justify-center bg-[#0F141F] ${className}`}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 28% 30%, rgba(245,158,11,0.22) 0%, rgba(15,20,31,0) 52%), radial-gradient(circle at 78% 72%, rgba(56,189,248,0.18) 0%, rgba(15,20,31,0) 50%), radial-gradient(circle at 50% 95%, rgba(220,38,38,0.16) 0%, rgba(15,20,31,0) 45%), linear-gradient(145deg, #17151D 0%, #0F141F 55%, #0B0E14 100%)',
          }}
        />
        <div className="relative z-10 flex flex-col items-center gap-3 px-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/12 border border-amber-400/35 flex items-center justify-center shadow-[0_0_32px_-8px_rgba(245,158,11,0.5)]">
            <Coffee className="w-8 h-8 text-amber-300" />
          </div>
          <span className="text-[11px] font-black tracking-[0.2em] uppercase text-white/75">
            CARZ LOUNGE &amp; CAFE
          </span>
          <div className="flex items-center gap-1.5">
            <span className="h-1 w-8 rounded-full bg-[#DC2626]/80" />
            <span className="h-1 w-3 rounded-full bg-[#38BDF8]/80" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}

function InstagramIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.25" />
      <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M13.5 21v-7.5h2.52l.38-2.95H13.5V8.67c0-.85.24-1.43 1.46-1.43h1.56V4.6c-.27-.04-1.2-.12-2.28-.12-2.25 0-3.8 1.38-3.8 3.9v2.17H7.88v2.95h2.56V21h3.06Z" />
    </svg>
  );
}

function TikTokIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.59 2.59 0 0 1-2.59-2.59 2.59 2.59 0 0 1 2.59-2.59c.27 0 .52.04.76.12V9.69a5.7 5.7 0 0 0-.76-.05A5.68 5.68 0 0 0 4.18 15.3 5.68 5.68 0 0 0 9.86 21a5.68 5.68 0 0 0 5.68-5.68V8.98a7.34 7.34 0 0 0 4.28 1.37V7.28a4.28 4.28 0 0 1-3.22-1.46Z" />
    </svg>
  );
}

function arrangeMainPackages(services: WashService[]): WashService[] {
  const top3 = services.slice(0, 3);
  if (top3.length < 3) return top3;
  // Place Full Wash in the center slot so it stands out as Most Popular
  const featuredIdx = top3.findIndex(
    (s) => s.id === 'full-wash' || s.name_en.toLowerCase().includes('full')
  );
  if (featuredIdx === -1 || featuredIdx === 1) return top3;
  const featured = top3[featuredIdx];
  const rest = top3.filter((_, i) => i !== featuredIdx);
  return [rest[0], featured, rest[1]];
}

export function WelcomePage() {
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [lang, setLang] = useState<WelcomeLang>('ar');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showStickyCta, setShowStickyCta] = useState(false);
  const [headerSolid, setHeaderSolid] = useState(false);

  const { activeMainServices } = useServices({ readOnly: true });

  const isAr = lang === 'ar';
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  // Refresh live Cairo open/closed status every 60 seconds
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const isOpenNow = useMemo(() => {
    try {
      const { hour } = getCairoNowParts(new Date(nowMs));
      return hour >= WELCOME_CONFIG.openHour && hour < WELCOME_CONFIG.closeHour;
    } catch {
      // Safe fallback for older mobile browsers / in-app webviews (Egypt standard UTC+2)
      const fallbackHour = (new Date(nowMs).getUTCHours() + 2) % 24;
      return fallbackHour >= WELCOME_CONFIG.openHour && fallbackHour < WELCOME_CONFIG.closeHour;
    }
  }, [nowMs]);

  const packages = useMemo(
    () => arrangeMainPackages(activeMainServices),
    [activeMainServices]
  );

  const handleScroll = () => {
    const top = scrollRef.current?.scrollTop ?? 0;
    setHeaderSolid(top > 24);
    setShowStickyCta(top > 360);
  };

  const handleGoToBook = () => {
    navigate('/');
  };

  const experiences = isAr
    ? [
        {
          step: '01',
          icon: Zap,
          title: 'بدون انتظار',
          desc: 'احجز ميعادك أونلاين في ثواني وادخل في وقتك بالظبط بدون طابور.',
          accent: 'cyan',
        },
        {
          step: '02',
          icon: Activity,
          title: 'متابعة لايف',
          desc: 'تابع حالة غسيل عربيتك لحظة بلحظة وهننبهك أول ما تكون جاهزة.',
          accent: 'red',
        },
        {
          step: '03',
          icon: Coffee,
          title: 'استراحة وكافيه',
          desc: 'اطلب مشروباتك وسناكسك مباشرة من التطبيق وتوصلك لحد مكانك.',
          accent: 'amber',
        },
      ]
    : [
        {
          step: '01',
          icon: Zap,
          title: 'Skip the Line',
          desc: 'Reserve your exact time slot online in seconds and drive straight in.',
          accent: 'cyan',
        },
        {
          step: '02',
          icon: Activity,
          title: 'Live Tracking',
          desc: 'Follow your wash progress in real time and get alerted when ready.',
          accent: 'red',
        },
        {
          step: '03',
          icon: Coffee,
          title: 'Lounge Comfort',
          desc: 'Order drinks and snacks straight to your seat right from the app.',
          accent: 'amber',
        },
      ];

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      dir={isAr ? 'rtl' : 'ltr'}
      lang={lang}
      className="app-viewport app-scroll relative bg-[#0B0E14] text-white"
    >
      {/* 1. Sticky Minimal Header */}
      <header
        className={`sticky top-0 z-40 transition-all duration-200 ${
          headerSolid
            ? 'bg-[#0B0E14]/92 backdrop-blur-md border-b border-[#263042]/90 shadow-[0_10px_30px_-18px_rgba(0,0,0,0.9)]'
            : 'bg-gradient-to-b from-[#0B0E14]/90 via-[#0B0E14]/55 to-transparent border-b border-transparent'
        }`}
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 cursor-pointer shrink-0"
          >
            <img
              src="/logo.png"
              alt="Carz"
              className="h-9 w-auto object-contain drop-shadow-[0_2px_10px_rgba(56,189,248,0.28)]"
            />
            <div className="hidden sm:flex flex-col text-start">
              <span className="text-[13px] font-black tracking-wide leading-none text-white">
                {isAr ? WELCOME_CONFIG.brandNameAr : WELCOME_CONFIG.brandNameEn}
              </span>
              <span className="text-[10px] font-medium text-[#94A3B8] leading-tight mt-0.5">
                {isAr ? 'مصر الجديدة' : 'Heliopolis'}
              </span>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {/* Compact AR / EN Toggle */}
            <button
              id="welcome-lang-toggle"
              type="button"
              onClick={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
              className="rounded-full bg-[#141923]/90 border border-[#263042] hover:border-[#38BDF8]/60 px-3 py-1.5 text-[12px] font-extrabold text-white transition-colors cursor-pointer ltr-num"
              aria-label="Toggle Language"
            >
              {isAr ? 'EN' : 'عربي'}
            </button>

            <button
              id="welcome-header-book-btn"
              type="button"
              onClick={handleGoToBook}
              className="carz-btn-primary rounded-full px-4 py-1.5 text-[12.5px] font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>{isAr ? 'احجز الآن' : 'Book Now'}</span>
              <ArrowIcon className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. Hero Section (Above the Fold) */}
      <section className="relative -mt-16 min-h-[82svh] sm:min-h-[76svh] flex items-center overflow-hidden">
        <div className="absolute inset-0">
          <WelcomeImage
            src={WELCOME_CONFIG.images.heroImage}
            alt={isAr ? 'مغسلة كارز مصر الجديدة' : 'Carz Car Wash Heliopolis'}
            variant="hero"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E14] via-[#0B0E14]/70 to-[#0B0E14]/55" />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 25%, rgba(56,189,248,0.14) 0%, rgba(11,14,20,0) 58%)',
            }}
          />
        </div>

        <div className="relative z-10 max-w-4xl mx-auto px-4 pt-28 pb-14 w-full flex flex-col items-center text-center">
          {/* Live Cairo Status Pill */}
          <div
            id="welcome-live-status"
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 border text-[12px] font-bold backdrop-blur-md mb-5 ${
              isOpenNow
                ? 'bg-[#0F241E]/85 border-[#10B981]/50 text-[#34D399]'
                : 'bg-[#241B11]/85 border-amber-500/45 text-amber-300'
            }`}
          >
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              {isOpenNow && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981] opacity-75" />
              )}
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  isOpenNow ? 'bg-[#10B981]' : 'bg-amber-400'
                }`}
              />
            </span>
            <span>
              {isOpenNow
                ? isAr
                  ? 'مفتوح الآن (١٢ ظهراً – ١٢ منتصف الليل)'
                  : 'Open Now (12 PM – 12 AM)'
                : isAr
                  ? 'نفتح الساعة ١٢ ظهراً'
                  : 'Opens Today at 12:00 PM'}
            </span>
          </div>

          <h1 className="text-[31px] sm:text-[44px] md:text-[52px] font-black leading-[1.18] tracking-tight text-white max-w-2xl">
            {isAr ? (
              <>
                عربيتك بتتغسل..{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-l from-[#38BDF8] via-[#7DD3FC] to-[#F87171]">
                  وإنت مستريح!
                </span>
              </>
            ) : (
              <>
                Your Car Gets Spotless..{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#38BDF8] via-[#7DD3FC] to-[#F87171]">
                  While You Relax!
                </span>
              </>
            )}
          </h1>

          <p className="mt-4 text-[15px] sm:text-[17px] font-medium text-[#CBD5E1] leading-relaxed max-w-xl">
            {isAr
              ? 'احجز ميعاد غسلتك في ٣٠ ثانية، تابع عربيتك لايف، واستمتع بالكافيه بدون انتظار.'
              : 'Book your wash slot in 30 seconds, track your car live, and enjoy our lounge cafe—no waiting in line.'}
          </p>

          {/* Dual CTAs */}
          <div className="mt-7 w-full max-w-md flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              id="welcome-hero-book-btn"
              type="button"
              onClick={handleGoToBook}
              className="carz-btn-primary rounded-2xl px-6 py-3.5 text-[15px] font-black flex items-center justify-center gap-2 cursor-pointer sm:flex-1"
            >
              <span>{isAr ? 'احجز غسلتك الآن' : 'Book Your Wash Now'}</span>
              <ArrowIcon className="w-4 h-4 shrink-0" />
            </button>

            <a
              id="welcome-hero-directions-btn"
              href={WELCOME_CONFIG.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-2xl px-5 py-3.5 bg-[#141923]/80 backdrop-blur-md border border-[#38BDF8]/45 hover:border-[#38BDF8] hover:bg-[#192334] text-white text-[14.5px] font-extrabold flex items-center justify-center gap-2 transition-colors sm:flex-1"
            >
              <Navigation className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <span>{isAr ? 'الموقع على الخريطة' : 'Get Directions'}</span>
            </a>
          </div>

          {/* Subtle Location Tag */}
          <div className="mt-6 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#94A3B8]">
            <MapPin className="w-3.5 h-3.5 text-[#F87171] shrink-0" />
            <span>{isAr ? WELCOME_CONFIG.areaAr : WELCOME_CONFIG.areaEn}</span>
          </div>
        </div>
      </section>

      <main className="max-w-5xl mx-auto px-4 flex flex-col gap-12 sm:gap-16 pb-28 md:pb-16">
        {/* 3. 3-Step Carz Experience Strip */}
        <section aria-label={isAr ? 'تجربة كارز' : 'Carz Experience'} className="-mt-6 relative z-20">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {experiences.map((item) => {
              const Icon = item.icon;
              const accentClass =
                item.accent === 'cyan'
                  ? 'bg-[#38BDF8]/12 border-[#38BDF8]/35 text-[#38BDF8]'
                  : item.accent === 'red'
                    ? 'bg-[#DC2626]/14 border-[#DC2626]/40 text-[#F87171]'
                    : 'bg-amber-500/14 border-amber-400/40 text-amber-300';

              return (
                <div
                  key={item.step}
                  className="carz-card rounded-2xl p-4 flex items-start gap-3.5"
                >
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${accentClass}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="ltr-num text-[10px] font-black text-[#64748B] tracking-widest">
                        {item.step}
                      </span>
                      <h2 className="text-[15.5px] font-black text-white leading-snug">
                        {item.title}
                      </h2>
                    </div>
                    <p className="text-[12.5px] font-medium text-[#94A3B8] leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. 3 Main Wash Packages (Synced Live with Firestore services) */}
        <section id="packages" className="flex flex-col gap-5">
          <div className="flex flex-col items-center text-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black tracking-wider uppercase text-[#38BDF8]">
              <Sparkles className="w-3.5 h-3.5" />
              {isAr ? 'باقات الغسيل الأساسية' : 'Main Wash Packages'}
            </span>
            <h2 className="text-[24px] sm:text-[30px] font-black text-white leading-tight">
              {isAr ? 'اختر الباقة المناسبة لعربيتك' : 'Choose the Right Wash for Your Car'}
            </h2>
            <p className="text-[13px] font-medium text-[#94A3B8]">
              {isAr
                ? 'أسعار واضحة ومباشرة — ادفع كاش أو إنستاباي أو فودافون كاش عند الاستلام.'
                : 'Clear upfront pricing — pay with Cash, InstaPay, or Vodafone Cash at pickup.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
            {packages.map((pkg, idx) => {
              const isFeatured =
                packages.length === 3
                  ? idx === 1
                  : pkg.id === 'full-wash' || pkg.name_en.toLowerCase().includes('full');
              const highlightObj =
                WELCOME_CONFIG.packageHighlights[pkg.id] ?? WELCOME_CONFIG.defaultPackageHighlights;
              const bullets = isAr ? highlightObj.ar : highlightObj.en;

              return (
                <article
                  key={pkg.id}
                  className={`relative rounded-3xl p-5 flex flex-col justify-between gap-5 transition-transform ${
                    isFeatured
                      ? 'bg-gradient-to-b from-[#172133] via-[#131A27] to-[#111520] border border-[#38BDF8]/70 shadow-[0_0_0_1px_rgba(56,189,248,0.22),0_18px_40px_-18px_rgba(56,189,248,0.45)] md:-my-2'
                      : 'carz-card'
                  }`}
                >
                  {isFeatured && (
                    <span className="absolute -top-3 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 rounded-full bg-gradient-to-r from-[#DC2626] to-[#E11D48] px-3.5 py-1 text-[11px] font-black text-white shadow-[0_6px_16px_-4px_rgba(220,38,38,0.75)] whitespace-nowrap">
                      {isAr ? 'الأكثر طلباً' : 'Most Popular'}
                    </span>
                  )}

                  <div className="flex flex-col gap-3.5 pt-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-col">
                        <h3 className="text-[19px] font-black text-white leading-snug">
                          {isAr ? pkg.name_ar : pkg.name_en}
                        </h3>
                        <span
                          dir={isAr ? 'ltr' : 'rtl'}
                          className="text-[11.5px] font-semibold text-[#94A3B8] mt-0.5 text-start"
                        >
                          {isAr ? pkg.name_en : pkg.name_ar}
                        </span>
                      </div>
                      {pkg.duration_mins > 0 && (
                        <span className="ltr-num shrink-0 rounded-full bg-[#0B0E14]/80 border border-[#263042] px-2.5 py-1 text-[11px] font-bold text-[#94A3B8]">
                          ~{pkg.duration_mins}m
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1.5 border-y border-[#263042]/80 py-3">
                      <span
                        className={`ltr-num text-[34px] font-black leading-none ${
                          isFeatured ? 'text-[#38BDF8]' : 'text-white'
                        }`}
                      >
                        {pkg.price_egp}
                      </span>
                      <span className="text-[13px] font-bold text-[#94A3B8]">
                        {isAr ? 'جنيه' : 'EGP'}
                      </span>
                    </div>

                    <ul className="flex flex-col gap-2.5">
                      {bullets.map((line) => (
                        <li
                          key={line}
                          className="flex items-start gap-2 text-[13px] font-medium text-[#CBD5E1] leading-snug"
                        >
                          <span
                            className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                              isFeatured
                                ? 'bg-[#38BDF8]/18 text-[#38BDF8]'
                                : 'bg-[#10B981]/16 text-[#34D399]'
                            }`}
                          >
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={handleGoToBook}
                    className={`w-full rounded-2xl py-3 px-4 text-[14px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      isFeatured
                        ? 'carz-btn-primary'
                        : 'bg-[#1B2435] hover:bg-[#232F46] border border-[#2E3C54] text-white'
                    }`}
                  >
                    <span>{isAr ? 'احجز الآن' : 'Book This Package'}</span>
                    <ArrowIcon className="w-4 h-4 shrink-0" />
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        {/* 5. Carz Lounge & Cafe Teaser (NO pricing, NO menu items) */}
        <section className="flex flex-col items-center gap-4">
          <div className="w-full carz-card rounded-3xl overflow-hidden grid grid-cols-1 md:grid-cols-2 border-[#2C3649]">
            <div className="relative h-56 md:h-auto md:min-h-[270px] overflow-hidden">
              <WelcomeImage
                src={WELCOME_CONFIG.images.loungeImage}
                alt={isAr ? 'استراحة وكافيه كارز' : 'Carz Lounge and Cafe'}
                variant="lounge"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141923]/65 via-transparent to-transparent md:bg-none" />
            </div>

            <div className="p-6 sm:p-8 flex flex-col justify-center gap-4">
              <span className="inline-flex self-start items-center gap-1.5 rounded-full bg-amber-500/12 border border-amber-400/35 px-3 py-1 text-[11px] font-black text-amber-300">
                <Coffee className="w-3.5 h-3.5" />
                {isAr ? 'كافيه واستراحة كارز' : 'Carz Lounge Cafe'}
              </span>

              <h2 className="text-[23px] sm:text-[26px] font-black text-white leading-snug">
                {isAr ? 'استمتع بوقتك في كافيه Carz' : 'Relax in the Carz Lounge'}
              </h2>

              <p className="text-[14px] font-medium text-[#CBD5E1] leading-relaxed">
                {isAr
                  ? 'مشروبات ساخنة وباردة وسناكس توصلك لمكانك وإحنا بنهتم بعربيتك، اطلبها مباشرة من موبايلك.'
                  : 'Hot & cold drinks and fresh snacks delivered right to your seat while we detail your car—ordered straight from your phone.'}
              </p>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleGoToBook}
                  className="inline-flex items-center gap-2 text-[13.5px] font-extrabold text-[#38BDF8] hover:text-[#7DD3FC] transition-colors cursor-pointer"
                >
                  <span>
                    {isAr ? 'احجز غسلتك واستمتع بالاستراحة' : 'Book your wash & relax inside'}
                  </span>
                  <ArrowIcon className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          </div>

          {/* Coming Soon: Mobile Home Wash Teaser Badge */}
          <div className="inline-flex items-center gap-2 rounded-full bg-[#141923] border border-amber-400/40 px-4 py-2 text-[12.5px] font-bold text-amber-200 shadow-[0_6px_22px_-10px_rgba(245,158,11,0.35)]">
            <Truck className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {isAr ? 'قريباً: غسيل السيارات عند بيتك' : 'Coming Soon: Mobile Home Wash'}
            </span>
          </div>
        </section>

        {/* 6. Location, Hours & Direct Social Footer */}
        <footer className="rounded-3xl bg-[#10151F] border border-[#263042] p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2.5">
                <img src="/logo.png" alt="Carz" className="h-9 w-auto object-contain" />
                <div className="flex flex-col">
                  <span className="text-[16px] font-black text-white leading-none">
                    {isAr ? WELCOME_CONFIG.brandNameAr : WELCOME_CONFIG.brandNameEn}
                  </span>
                  <span className="text-[11px] font-medium text-[#94A3B8] mt-1">
                    {isAr ? WELCOME_CONFIG.taglineAr : WELCOME_CONFIG.taglineEn}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2 text-[13px] font-medium text-[#CBD5E1] mt-1">
                <MapPin className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                <span>{isAr ? WELCOME_CONFIG.addressAr : WELCOME_CONFIG.addressEn}</span>
              </div>

              <div className="flex items-center gap-2 text-[13px] font-semibold text-[#38BDF8]">
                <Clock className="w-4 h-4 shrink-0" />
                <span>{isAr ? WELCOME_CONFIG.hoursAr : WELCOME_CONFIG.hoursEn}</span>
              </div>
            </div>

            {/* Direct Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={WELCOME_CONFIG.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-[#172235] hover:bg-[#1E2C45] border border-[#38BDF8]/45 px-4 py-2.5 text-[13px] font-bold text-[#38BDF8] flex items-center gap-2 transition-colors"
              >
                <Navigation className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'فتح في خرائط جوجل' : 'Open in Google Maps'}</span>
              </a>

              <a
                href={WELCOME_CONFIG.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-[#0F241E] hover:bg-[#143027] border border-[#10B981]/45 px-4 py-2.5 text-[13px] font-bold text-[#34D399] flex items-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
              </a>

              <a
                href={WELCOME_CONFIG.phoneHref}
                className="rounded-xl bg-[#1A202D] hover:bg-[#232B3C] border border-[#2F3B52] px-4 py-2.5 text-[13px] font-bold text-white flex items-center gap-2 transition-colors"
              >
                <Phone className="w-4 h-4 text-[#F87171] shrink-0" />
                <span className="ltr-num">{isAr ? 'اتصل بنا' : 'Call Us'}</span>
              </a>
            </div>
          </div>

          <div className="border-t border-[#1F293B] pt-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Direct Social Icons */}
            <div className="flex items-center gap-2.5">
              <a
                href={WELCOME_CONFIG.socials.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Carz Instagram"
                className="w-10 h-10 rounded-xl bg-[#141923] hover:bg-[#1E2636] border border-[#263042] hover:border-pink-400/50 text-[#CBD5E1] hover:text-pink-300 flex items-center justify-center transition-colors"
              >
                <InstagramIcon className="w-5 h-5" />
              </a>

              <a
                href={WELCOME_CONFIG.socials.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Carz Facebook"
                className="w-10 h-10 rounded-xl bg-[#141923] hover:bg-[#1E2636] border border-[#263042] hover:border-[#38BDF8]/50 text-[#CBD5E1] hover:text-[#38BDF8] flex items-center justify-center transition-colors"
              >
                <FacebookIcon className="w-5 h-5" />
              </a>

              <a
                href={WELCOME_CONFIG.socials.tiktok}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Carz TikTok"
                className="w-10 h-10 rounded-xl bg-[#141923] hover:bg-[#1E2636] border border-[#263042] hover:border-white/50 text-[#CBD5E1] hover:text-white flex items-center justify-center transition-colors"
              >
                <TikTokIcon className="w-5 h-5" />
              </a>
            </div>

            <div className="flex items-center gap-3 text-[11.5px] font-medium text-[#64748B]">
              <span className="ltr-num">{WELCOME_CONFIG.phoneDisplay}</span>
              <span>•</span>
              <span className="ltr-num">© 2026 Carz Heliopolis</span>
            </div>
          </div>
        </footer>
      </main>

      {/* 7. Sticky Mobile Bottom Booking Bar (appears after scrolling past hero) */}
      <div
        className={`md:hidden fixed inset-x-0 bottom-0 z-40 px-4 pt-3 bg-[#0B0E14]/92 backdrop-blur-md border-t border-[#263042] transition-all duration-300 ${
          showStickyCta
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : 'translate-y-full opacity-0 pointer-events-none'
        }`}
        style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
      >
        <button
          id="welcome-sticky-book-btn"
          type="button"
          onClick={handleGoToBook}
          className="carz-btn-primary w-full rounded-2xl py-3.5 px-5 text-[15px] font-black flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>{isAr ? 'احجز غسلتك الآن' : 'Book Your Wash Now'}</span>
          <ArrowIcon className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </div>
  );
}
