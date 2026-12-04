import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Car,
  ChevronLeft,
  LogOut,
  Package,
  SlidersHorizontal,
  Tag,
} from 'lucide-react';
import { BilingualLabel } from '../components/BilingualLabel';
import { CounterQueueView } from '../components/counter/CounterQueueView';
import { DiscountsTab } from '../components/owner/DiscountsTab';
import { PaymentVerificationSection } from '../components/owner/PaymentVerificationSection';
import { ReportsTab } from '../components/owner/ReportsTab';
import { ServicesTab } from '../components/owner/ServicesTab';
import { StorageTab } from '../components/owner/StorageTab';
import { useAuth } from '../context/useAuth';
import { useAllBookings } from '../hooks/useBookings';
import { useDiscounts } from '../hooks/useDiscounts';
import { useInventory } from '../hooks/useInventory';
import { useServices } from '../hooks/useServices';

type OwnerTab = 'queue' | 'reports' | 'services' | 'discounts' | 'storage';

const OWNER_TABS: Array<{
  id: OwnerTab;
  ar: string;
  en: string;
  icon: typeof Car;
}> = [
  { id: 'queue', ar: 'الطابور', en: 'Queue', icon: Car },
  { id: 'reports', ar: 'التقارير', en: 'Reports', icon: BarChart3 },
  { id: 'storage', ar: 'المخزون', en: 'Storage', icon: Package },
  { id: 'services', ar: 'الخدمات', en: 'Services', icon: SlidersHorizontal },
  { id: 'discounts', ar: 'الخصومات', en: 'Discounts', icon: Tag },
];

export function OwnerDashboard() {
  const { signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<OwnerTab>('queue');
  const scrollRef = useRef<HTMLElement>(null);

  const {
    bookings,
    activeQueue,
    waitingCount,
    washingCount,
    completedTodayCount,
    loading: bookingsLoading,
  } = useAllBookings(true);

  const {
    mainServices,
    addonServices,
    activeMainServices,
    activeAddonServices,
    loading: servicesLoading,
  } = useServices();

  const { discounts, loading: discountsLoading } = useDiscounts(true);
  const {
    items: inventoryItems,
    totalCount: inventoryTotal,
    lowStockCount,
    loading: inventoryLoading,
  } = useInventory(true);

  const pendingPaymentsCount = bookings.filter(
    (b) => b.paymentStatus === 'pending_verification'
  ).length;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  return (
    <div className="app-viewport bg-[#0B0E14] text-white flex flex-col overflow-hidden">
      {/* Owner Header: Solid #0B0E14 with iOS status-bar/notch safe-area inset + Log Out */}
      <header className="shrink-0 z-30 bg-[#0B0E14] border-b border-[#263042] pt-[env(safe-area-inset-top)]">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="Carz"
              className="h-[40px] w-auto object-contain select-none shrink-0"
            />
            <div className="h-6 w-px bg-[#263042] shrink-0" />
            <div className="min-w-0">
              <h1 className="text-[15px] sm:text-[16px] font-extrabold text-white leading-tight truncate">
                لوحة المالك • <span dir="ltr">Owner</span>
              </h1>
              <p
                dir="ltr"
                className="text-[10px] sm:text-[11px] font-medium text-[#38BDF8]/80 truncate"
              >
                Carz Heliopolis Management
              </p>
            </div>
          </div>

          <button
            id="owner-logout-btn"
            type="button"
            onClick={() => void signOut()}
            aria-label="خروج / Log Out"
            title="خروج / Log Out"
            className="rounded-xl bg-[#141923] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 px-3 py-1.5 flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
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

      {/* Scrollable Middle Viewport */}
      <main ref={scrollRef} className="flex-1 min-h-0 app-scroll">
        <div className="max-w-5xl w-full mx-auto px-4 pt-4 sm:pt-6 pb-6 flex flex-col gap-5">
          {activeTab === 'queue' && (
            <>
              <PaymentVerificationSection bookings={bookings} />

              {/* Dedicated Storage Management Summary / Navigation Tile */}
              <button
                id="owner-storage-tile"
                type="button"
                onClick={() => setActiveTab('storage')}
                className={`w-full rounded-2xl p-4 border text-start flex items-center justify-between gap-3 transition-all cursor-pointer ${
                  lowStockCount > 0
                    ? 'bg-[#1A1318] border-[#DC2626]/50 hover:border-[#DC2626]'
                    : 'carz-card hover:border-[#38BDF8]/50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                      lowStockCount > 0
                        ? 'bg-[#DC2626]/15 border-[#DC2626]/45 text-[#DC2626]'
                        : 'bg-[#38BDF8]/15 border-[#38BDF8]/35 text-[#38BDF8]'
                    }`}
                  >
                    <Package className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <BilingualLabel ar="إدارة المخزون" en="Storage Management" size="md" />
                    <span className="text-[12px] font-semibold text-[#94A3B8] mt-0.5">
                      <span className="ltr-num font-extrabold text-white">{inventoryTotal}</span>{' '}
                      خامات مسجلة •{' '}
                      <span dir="ltr">{inventoryTotal} tracked materials</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {lowStockCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626]/20 border border-[#DC2626]/55 px-2.5 py-1 text-[11px] font-extrabold text-red-300">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#DC2626]" />
                      <span className="ltr-num">{lowStockCount}</span> منخفض
                    </span>
                  )}
                  <ChevronLeft className="w-5 h-5 text-[#94A3B8]" />
                </div>
              </button>

              <CounterQueueView
                activeQueue={activeQueue}
                waitingCount={waitingCount}
                washingCount={washingCount}
                completedTodayCount={completedTodayCount}
                loading={bookingsLoading}
                mainServices={activeMainServices}
                addonServices={activeAddonServices}
              />
            </>
          )}

          {activeTab === 'reports' && (
            <>
              <PaymentVerificationSection bookings={bookings} />
              <ReportsTab bookings={bookings} loading={bookingsLoading} />
            </>
          )}

          {activeTab === 'storage' && (
            <StorageTab
              items={inventoryItems}
              lowStockCount={lowStockCount}
              loading={inventoryLoading}
            />
          )}

          {activeTab === 'services' && (
            <ServicesTab
              mainServices={mainServices}
              addonServices={addonServices}
              loading={servicesLoading}
            />
          )}

          {activeTab === 'discounts' && (
            <DiscountsTab discounts={discounts} loading={discountsLoading} />
          )}
        </div>
      </main>

      {/* Owner Bottom Navigation Bar */}
      <nav
        aria-label="Owner Navigation"
        className="shrink-0 z-40 bg-[#141923] border-t border-[#263042] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-5xl mx-auto grid grid-cols-5 h-[68px]">
          {OWNER_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const showQueueDot = tab.id === 'queue' && activeQueue.length > 0;

            return (
              <button
                key={tab.id}
                id={`owner-tab-${tab.id}`}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className="relative h-full flex flex-col items-center justify-center px-1 transition-colors cursor-pointer"
              >
                <span
                  className={`absolute top-0 inset-x-3 sm:inset-x-6 h-[3px] rounded-b-full transition-all ${
                    isActive ? 'bg-[#DC2626] opacity-100' : 'bg-transparent opacity-0'
                  }`}
                />

                <div className="relative mb-1">
                  <Icon
                    className={`w-5 h-5 transition-colors ${
                      isActive ? 'text-[#DC2626]' : 'text-[#94A3B8]'
                    }`}
                  />
                  {showQueueDot && (
                    <span className="absolute -top-0.5 -left-1 w-2 h-2 rounded-full bg-[#38BDF8] ring-2 ring-[#141923]" />
                  )}
                  {tab.id === 'reports' && pendingPaymentsCount > 0 && (
                    <span className="ltr-num absolute -top-1.5 -left-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-black flex items-center justify-center ring-2 ring-[#141923]">
                      {pendingPaymentsCount}
                    </span>
                  )}
                  {tab.id === 'storage' && lowStockCount > 0 && (
                    <span className="ltr-num absolute -top-1.5 -left-2.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-[#0B0E14] text-[10px] font-black flex items-center justify-center ring-2 ring-[#141923]">
                      {lowStockCount}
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
      </nav>
    </div>
  );
}
