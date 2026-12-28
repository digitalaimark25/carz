import { useEffect, useRef, type ReactNode } from 'react';
import { Award, CalendarPlus, Car, Coffee, LogOut, MapPin, Truck } from 'lucide-react';
import { CARZ_STORE } from '../lib/storeInfo';
import { BilingualLabel } from './BilingualLabel';

export type CustomerTab = 'book' | 'status' | 'cafe' | 'loyalty';

interface CustomerShellProps {
  activeTab: CustomerTab;
  onTabChange: (tab: CustomerTab) => void;
  hasActiveWash: boolean;
  cafeBadgeCount?: number;
  onSignOut: () => void;
  bottomSlot?: ReactNode;
  children: ReactNode;
}

const NAV_TABS: Array<{
  id: CustomerTab;
  ar: string;
  en: string;
  icon: typeof CalendarPlus;
}> = [
  { id: 'book', ar: 'احجز', en: 'Book', icon: CalendarPlus },
  { id: 'status', ar: 'عربيتك', en: 'My Car', icon: Car },
  { id: 'cafe', ar: 'الكافيه', en: 'Cafe', icon: Coffee },
  { id: 'loyalty', ar: 'الهدايا', en: 'Loyalty', icon: Award },
];

export function CustomerShell({
  activeTab,
  onTabChange,
  hasActiveWash,
  cafeBadgeCount = 0,
  onSignOut,
  bottomSlot,
  children,
}: CustomerShellProps) {
  const scrollRef = useRef<HTMLElement>(null);

  // Reset scroll to top cleanly when switching tabs
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  return (
    <div className="app-viewport bg-[#0B0E14] text-white flex justify-center overflow-hidden">
      <div className="w-full max-w-md h-full flex flex-col md:border-x md:border-[#263042] bg-[#0B0E14]">
        {/* Top Header: Flex-locked solid #0B0E14 below Dynamic Island / iOS status bar */}
        <header className="shrink-0 z-30 bg-[#0B0E14] border-b border-[#263042] pt-[env(safe-area-inset-top)]">
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/logo.png"
                alt="Carz"
                className="h-[44px] w-auto object-contain select-none shrink-0"
              />
              <div className="h-7 w-px bg-[#263042] shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="inline-flex items-center gap-1 text-[13px] font-bold text-white leading-tight truncate">
                  <MapPin className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                  <span className="truncate">{CARZ_STORE.locationShortAr}</span>
                </span>
                <span
                  dir="ltr"
                  className="text-[10px] font-medium text-[#94A3B8]/70 leading-tight truncate mt-0.5"
                >
                  {CARZ_STORE.locationShortEn}
                </span>
              </div>
            </div>

            <button
              id="header-logout-btn"
              type="button"
              onClick={onSignOut}
              aria-label="خروج / Log Out"
              title="خروج / Log Out"
              className="rounded-xl bg-[#141923] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 px-2.5 py-1.5 flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="inline-flex flex-col items-start text-start leading-none">
                <span className="text-[12px] font-bold text-white leading-tight">خروج</span>
                <span dir="ltr" className="text-[9.5px] font-medium text-[#94A3B8]/80 leading-tight">
                  Log Out
                </span>
              </span>
            </button>
          </div>
        </header>

        {/* Internal Scrollable Content Area — strictly bounded between Header & Footer */}
        <main ref={scrollRef} className="flex-1 min-h-0 app-scroll px-4 pt-4 pb-6">
          {children}
        </main>

        {/* Flex-locked Sticky Confirm CTA / Cafe Cart Bar — physically above Bottom Nav */}
        {bottomSlot && (
          <div className="shrink-0 z-30 px-4 py-2.5 bg-[#0B0E14] border-t border-[#263042]/80">
            {bottomSlot}
          </div>
        )}

        {/* Flex-locked 5-Tab Bottom Navigation Bar — cleanly above iOS Home Indicator */}
        <nav
          aria-label="Primary Navigation"
          className="shrink-0 z-40 bg-[#141923] border-t border-[#263042] pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-5 h-[70px]">
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const showCyanDot = tab.id === 'status' && hasActiveWash;
              const showCafeBadge = tab.id === 'cafe' && cafeBadgeCount > 0;

              return (
                <button
                  key={tab.id}
                  id={`nav-tab-${tab.id}`}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className="relative h-full flex flex-col items-center justify-center px-0.5 pt-1 transition-colors cursor-pointer min-w-0"
                >
                  {/* Active top bar in Primary Brand Red (#DC2626) */}
                  <span
                    className={`absolute top-0 inset-x-2.5 h-[3px] rounded-b-full transition-all ${
                      isActive ? 'bg-[#DC2626] opacity-100' : 'bg-transparent opacity-0'
                    }`}
                  />

                  <div className="relative mb-1">
                    <Icon
                      className={`w-[18px] h-[18px] transition-colors ${
                        isActive ? 'text-[#DC2626]' : 'text-[#94A3B8]'
                      }`}
                    />
                    {showCyanDot && (
                      <span className="absolute -top-0.5 -left-1 flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#38BDF8] opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#38BDF8] ring-2 ring-[#141923]" />
                      </span>
                    )}
                    {showCafeBadge && (
                      <span className="ltr-num absolute -top-1.5 -left-2.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-[#140E0A] text-[9.5px] font-black flex items-center justify-center ring-2 ring-[#141923]">
                        {cafeBadgeCount > 9 ? '9+' : cafeBadgeCount}
                      </span>
                    )}
                  </div>

                  <BilingualLabel
                    ar={tab.ar}
                    en={tab.en}
                    size="xs"
                    align="center"
                    arClassName={`whitespace-nowrap text-[10.5px] leading-tight ${isActive ? 'text-[#DC2626]' : 'text-[#E2E8F0]'}`}
                    enClassName={`whitespace-nowrap text-[8.5px] leading-tight ${isActive ? 'text-[#DC2626]/80' : 'text-[#94A3B8]/70'}`}
                  />
                </button>
              );
            })}

            {/* 5th Tab: Locked Non-Interactive "Mobile Wash / Coming Soon" Teaser */}
            <button
              id="nav-tab-mobile-wash-soon"
              type="button"
              disabled
              aria-disabled="true"
              tabIndex={-1}
              title="Coming Soon / قريباً"
              aria-label="غسيل متنقل - قريباً / Mobile Wash - Coming Soon"
              className="relative h-full flex flex-col items-center justify-center px-0.5 min-w-0 opacity-65 cursor-not-allowed select-none"
            >
              <span className="mb-0.5 whitespace-nowrap rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/45 shadow-[0_0_10px_-2px_rgba(245,158,11,0.45)] px-1.5 py-[1px] text-[7.5px] font-black leading-none tracking-tight">
                قريباً
              </span>

              <Truck className="w-[17px] h-[17px] text-slate-400 mb-0.5 shrink-0" />

              <BilingualLabel
                ar="غسيل متنقل"
                en="Mobile Wash"
                size="xs"
                align="center"
                arClassName="whitespace-nowrap text-[9.5px] leading-tight tracking-tight text-slate-300"
                enClassName="whitespace-nowrap text-[7.5px] leading-tight tracking-tight text-amber-400/90 font-bold"
              />
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
