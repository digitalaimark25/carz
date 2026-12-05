import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { BilingualLabel } from './BilingualLabel';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallBanner() {
  const { shouldShowBanner, isIOS, canPromptNative, promptInstall, dismiss } =
    usePWAInstall();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  if (!shouldShowBanner) return null;

  const handleInstallClick = async () => {
    if (canPromptNative) {
      await promptInstall();
      return;
    }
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

      {/* iOS Safari Guided 2-Step Install Modal */}
      {iosGuideOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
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

              <div className="p-5 flex flex-col gap-3.5">
                <div className="rounded-2xl bg-[#0B0E14] border border-[#263042] p-3.5 flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/40 text-[#38BDF8] flex items-center justify-center shrink-0">
                    <Share className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[13.5px] font-extrabold text-white leading-snug">
                      1. اضغط على زر المشاركة (□↑) في أسفل المتصفح
                    </span>
                    <span dir="ltr" className="text-[11.5px] text-[#94A3B8] leading-snug">
                      Tap the Share button (□↑) at the bottom of Safari
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#0B0E14] border border-[#263042] p-3.5 flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981] flex items-center justify-center shrink-0">
                    <PlusSquare className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[13.5px] font-extrabold text-white leading-snug">
                      2. اختر &apos;إضافة إلى الشاشة الرئيسية&apos; (Add to Home Screen)
                    </span>
                    <span dir="ltr" className="text-[11.5px] text-[#94A3B8] leading-snug">
                      Scroll down and tap &apos;Add to Home Screen&apos;
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIosGuideOpen(false)}
                  className="carz-btn-primary w-full rounded-xl py-3 px-4 font-extrabold text-[14px] cursor-pointer mt-1"
                >
                  فهمت • Got It
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
