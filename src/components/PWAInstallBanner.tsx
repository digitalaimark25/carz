import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { ChevronDown, Download, X } from 'lucide-react';
import { BilingualLabel } from './BilingualLabel';
import { usePWAInstall } from '../hooks/usePWAInstall';

/** Official Apple iOS Share icon (rounded square with upward arrow from top center) */
function IOSShareSvg({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" />
    </svg>
  );
}

/** Official Apple iOS "Add to Home Screen" icon (rounded square with centered plus) */
function IOSAddToHomeSvg({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="3" y="3" width="18" height="18" rx="4.5" />
      <path d="M12 8v8" />
      <path d="M8 12h8" />
    </svg>
  );
}

export function PWAInstallBanner() {
  const { pathname } = useLocation();
  const {
    isStandalone,
    shouldShowBanner,
    isIOS,
    canPromptNative,
    promptInstall,
    dismiss,
  } = usePWAInstall();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  const normalizedPath = (pathname || window.location.pathname || '').toLowerCase();
  if (normalizedPath.startsWith('/welcome') || isStandalone || !shouldShowBanner) {
    return null;
  }

  const handleInstallClick = async () => {
    // Android / Chrome / Edge: direct 1-tap native OS install dialog only
    if (canPromptNative) {
      await promptInstall();
      return;
    }
    // iOS / iPadOS Safari: open visual illustrated guide modal
    if (isIOS) {
      setIosGuideOpen(true);
    }
  };

  return (
    <>
      {/* Sleek Non-Intrusive Floating Install Banner (Hidden in Standalone PWA & Print) */}
      <div
        id="pwa-install-banner"
        role="region"
        aria-label="Install Carz App"
        className="fixed bottom-[max(5.25rem,calc(env(safe-area-inset-bottom)+4.75rem))] inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-md z-[60] print:hidden"
      >
        <div className="rounded-2xl bg-[#141923]/95 backdrop-blur-md border border-[#38BDF8]/45 shadow-[0_14px_34px_-10px_rgba(0,0,0,0.85)] px-3.5 py-2.5 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/icon-192.png"
              alt="Carz"
              className="w-10 h-10 rounded-xl border border-[#263042] object-cover shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[12.5px] font-extrabold text-white leading-tight truncate">
                ثبّت تطبيق كارز لسهولة الحجز
              </p>
              <p dir="ltr" className="text-[10.5px] font-medium text-[#94A3B8] truncate">
                Install Carz App for faster booking
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              id="pwa-install-action-btn"
              type="button"
              onClick={() => void handleInstallClick()}
              className="carz-btn-primary rounded-xl px-3 py-2 text-[12px] font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-white shrink-0" />
              <span>تثبيت</span>
            </button>

            <button
              id="pwa-install-dismiss-btn"
              type="button"
              onClick={dismiss}
              aria-label="Dismiss install banner"
              className="w-8 h-8 rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#94A3B8]/60 text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* iOS / iPadOS Safari Visual Illustrated Guide Modal (ONLY on iOS when !deferredPrompt) */}
      {isIOS &&
        !canPromptNative &&
        iosGuideOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-xs flex flex-col items-center justify-end sm:justify-center px-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-4"
            onClick={() => setIosGuideOpen(false)}
          >
            <div
              id="ios-install-guide-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Install Carz on iPhone or iPad"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-[#141923] border border-[#38BDF8]/45 overflow-hidden shadow-2xl"
            >
              {/* Modal Header */}
              <div className="px-5 py-4 border-b border-[#263042] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/icon-192.png"
                    alt="Carz"
                    className="w-9 h-9 rounded-xl border border-[#263042]"
                  />
                  <BilingualLabel
                    ar="تثبيت تطبيق كارز على iPhone"
                    en="Install Carz on Safari (iOS)"
                    size="sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setIosGuideOpen(false)}
                  aria-label="Close guide"
                  className="w-8 h-8 rounded-xl bg-[#0B0E14] border border-[#263042] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-5 flex flex-col gap-3.5">
                {/* Step 1 Card: Official iOS Share Button inside Mini Safari Toolbar Preview */}
                <div className="rounded-2xl bg-[#0B0E14] border border-[#263042] p-3.5 flex flex-col gap-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[13.5px] font-extrabold text-white leading-snug">
                      ١. اضغط على زر المشاركة في شريط Safari بالأسفل
                    </span>
                    <span dir="ltr" className="text-[11.5px] text-[#94A3B8] leading-snug">
                      1. Tap the Share button in Safari&apos;s bottom bar
                    </span>
                  </div>

                  {/* Mini Safari Bottom Toolbar Preview Pill */}
                  <div
                    dir="ltr"
                    aria-hidden="true"
                    className="rounded-xl bg-[#1C2230] border border-[#2D384D] px-4 py-2 flex items-center justify-between"
                  >
                    <span className="text-[#64748B] text-[15px] font-semibold">‹</span>
                    <span className="text-[#475569] text-[15px] font-semibold">›</span>
                    <span className="w-9 h-9 rounded-xl bg-[#007AFF]/18 border border-[#007AFF]/60 text-[#007AFF] flex items-center justify-center shadow-[0_0_16px_-2px_rgba(0,122,255,0.6)]">
                      <IOSShareSvg className="w-5 h-5" />
                    </span>
                    <span className="w-4 h-4 rounded-xs border border-[#64748B]/70" />
                    <span className="w-4 h-4 rounded-xs border border-[#64748B]/70" />
                  </div>
                </div>

                {/* Step 2 Card: Official iOS Add to Home Screen Square-Plus Graphic */}
                <div className="rounded-2xl bg-[#0B0E14] border border-[#263042] p-3.5 flex flex-col gap-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[13.5px] font-extrabold text-white leading-snug">
                      ٢. اختر &apos;إضافة إلى الشاشة الرئيسية&apos; (Add to Home Screen)
                    </span>
                    <span dir="ltr" className="text-[11.5px] text-[#94A3B8] leading-snug">
                      2. Scroll down and tap &apos;Add to Home Screen&apos;
                    </span>
                  </div>

                  {/* Mini iOS Action Sheet Row Preview */}
                  <div
                    dir="ltr"
                    aria-hidden="true"
                    className="rounded-xl bg-[#1C2230] border border-[#2D384D] px-3.5 py-2.5 flex items-center justify-between"
                  >
                    <span className="text-[13px] font-semibold text-white">
                      Add to Home Screen
                    </span>
                    <span className="text-white">
                      <IOSAddToHomeSvg className="w-5 h-5" />
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIosGuideOpen(false)}
                  className="carz-btn-primary w-full rounded-xl py-3 px-4 font-extrabold text-[14px] cursor-pointer"
                >
                  فهمت • Got It
                </button>
              </div>
            </div>

            {/* Subtle Animated Downward Arrow Pointing to Safari's Bottom Center Share Button */}
            <div
              aria-hidden="true"
              className="mt-2.5 flex flex-col items-center text-[#007AFF] sm:hidden animate-bounce"
            >
              <ChevronDown className="w-6 h-6 stroke-[2.75] drop-shadow-[0_0_8px_rgba(0,122,255,0.75)]" />
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
