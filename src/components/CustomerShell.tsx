import type { ReactNode } from 'react';
import { Award, CalendarPlus, Car, LogOut, MapPin } from 'lucide-react';
import { CARZ_STORE } from '../lib/storeInfo';
import { BilingualLabel } from './BilingualLabel';

export type CustomerTab = 'book' | 'status' | 'loyalty';

interface CustomerShellProps {
  activeTab: CustomerTab;
  onTabChange: (tab: CustomerTab) => void;
  hasActiveWash: boolean;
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
  { id: 'status', ar: 'عربيتك', en: 'Status', icon: Car },
  { id: 'loyalty', ar: 'الهدايا', en: 'Loyalty', icon: Award },
];

export function CustomerShell({
  activeTab,
  onTabChange,
  hasActiveWash,
  onSignOut,
  bottomSlot,
  children,
}: CustomerShellProps) {
  return (
    <div className="min-h-dvh w-full bg-[#0B0E14] text-white overflow-x-hidden">
      <div className="max-w-md mx-auto min-h-dvh flex flex-col relative md:border-x md:border-[#263042] bg-[#0B0E14]">
        {/* Top Header: Solid #0B0E14 with iOS status-bar/notch safe-area inset */}
        <header className="sticky top-0 z-30 bg-[#0B0E14] border-b border-[#263042] pt-[env(safe-area-inset-top)]">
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
              aria-label="تسجيل الخروج / Sign Out"
              title="تسجيل الخروج / Sign Out"
              className="w-9 h-9 rounded-xl bg-[#141923] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Scrollable Content */}
        <main
          className={`flex-1 px-4 pt-4 ${
            bottomSlot
              ? 'pb-[calc(13.5rem+env(safe-area-inset-bottom))]'
              : 'pb-[calc(5.5rem+env(safe-area-inset-bottom))]'
          }`}
        >
          {children}
        </main>

        {/* Optional Sticky Action Slot above Bottom Nav (e.g. Confirm Booking CTA on Tab 1) */}
        {bottomSlot && (
          <div className="fixed bottom-[calc(68px+env(safe-area-inset-bottom))] inset-x-0 z-30 pointer-events-none">
            <div className="max-w-md mx-auto pointer-events-auto px-4 pb-2 pt-2 bg-[#0B0E14]/95 backdrop-blur-md border-t border-[#263042]/70">
              {bottomSlot}
            </div>
          </div>
        )}

        {/* Fixed 3-Tab Bottom Navigation Bar */}
        <nav
          aria-label="Primary Navigation"
          className="fixed bottom-0 inset-x-0 z-40 pointer-events-none"
        >
          <div className="max-w-md mx-auto pointer-events-auto bg-[#141923]/95 backdrop-blur-md border-t border-[#263042] md:border-x pb-[env(safe-area-inset-bottom)]">
            <div className="grid grid-cols-3 h-[68px]">
              {NAV_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                const showCyanDot = tab.id === 'status' && hasActiveWash;

                return (
                  <button
                    key={tab.id}
                    id={`nav-tab-${tab.id}`}
                    type="button"
                    onClick={() => onTabChange(tab.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className="relative h-full flex flex-col items-center justify-center px-2 transition-colors cursor-pointer"
                  >
                    {/* Active top bar in Primary Brand Red (#DC2626) */}
                    <span
                      className={`absolute top-0 inset-x-7 h-[3px] rounded-b-full transition-all ${
                        isActive ? 'bg-[#DC2626] opacity-100' : 'bg-transparent opacity-0'
                      }`}
                    />

                    <div className="relative mb-1">
                      <Icon
                        className={`w-5 h-5 transition-colors ${
                          isActive ? 'text-[#DC2626]' : 'text-[#94A3B8]'
                        }`}
                      />
                      {showCyanDot && (
                        <span className="absolute -top-0.5 -left-1 flex h-2.5 w-2.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#38BDF8] opacity-75" />
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#38BDF8] ring-2 ring-[#141923]" />
                        </span>
                      )}
                    </div>

                    <BilingualLabel
                      ar={tab.ar}
                      en={tab.en}
                      size="xs"
                      align="center"
                      arClassName={isActive ? 'text-[#DC2626]' : 'text-[#E2E8F0]'}
                      enClassName={isActive ? 'text-[#DC2626]/80' : 'text-[#94A3B8]/70'}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      </div>
    </div>
  );
}
