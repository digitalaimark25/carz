import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  BarChart3,
  Car,
  ChevronLeft,
  LogOut,
  Package,
  SlidersHorizontal,
  Tag,
  Wrench,
  X,
} from 'lucide-react';
import { BilingualLabel } from '../components/BilingualLabel';
import { CounterQueueView } from '../components/counter/CounterQueueView';
import { DiscountsTab } from '../components/owner/DiscountsTab';
import { MaintenanceTab } from '../components/owner/MaintenanceTab';
import { PaymentVerificationSection } from '../components/owner/PaymentVerificationSection';
import { PayrollTab } from '../components/owner/PayrollTab';
import { ReportsTab } from '../components/owner/ReportsTab';
import { ServicesTab } from '../components/owner/ServicesTab';
import { StorageTab } from '../components/owner/StorageTab';
import { useAuth } from '../context/useAuth';
import { useAllBookings } from '../hooks/useBookings';
import { useDiscounts } from '../hooks/useDiscounts';
import {
  getMaintenanceStatus,
  useEquipmentMaintenance,
} from '../hooks/useEquipmentMaintenance';
import { useInventory } from '../hooks/useInventory';
import { usePayroll } from '../hooks/usePayroll';
import { useServices } from '../hooks/useServices';

type OwnerTab =
  | 'queue'
  | 'reports'
  | 'services'
  | 'discounts'
  | 'storage'
  | 'maintenance'
  | 'payroll';

const OWNER_TABS: Array<{
  id: Exclude<OwnerTab, 'maintenance' | 'payroll'>;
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
  const [reminderDismissed, setReminderDismissed] = useState(false);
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

  const {
    items: equipmentItems,
    dueOrOverdueItems,
    totalCount: equipmentTotal,
    dueCount: maintenanceDueCount,
    todayKey,
    loading: equipmentLoading,
  } = useEquipmentMaintenance(true);

  const {
    records: payrollRecords,
    summary: payrollSummary,
    loading: payrollLoading,
  } = usePayroll(true);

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
          {/* Dismissible Top Equipment Maintenance Reminder Banner */}
          {!reminderDismissed &&
            maintenanceDueCount > 0 &&
            activeTab !== 'maintenance' && (
              <section
                id="owner-maintenance-reminder-banner"
                role="alert"
                className="rounded-2xl p-4 bg-[#1D1612] border border-amber-400/55 shadow-[0_10px_28px_-14px_rgba(245,158,11,0.45)] flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/45 text-amber-300 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <BilingualLabel
                      ar={`تنبيه صيانة المعدات (${maintenanceDueCount})`}
                      en="Equipment Maintenance Reminder"
                      size="sm"
                      arClassName="text-amber-300"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setReminderDismissed(true)}
                    aria-label="Dismiss reminder"
                    className="w-8 h-8 rounded-lg bg-[#0B0E14]/80 border border-[#263042] text-[#94A3B8] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <ul className="flex flex-col gap-1.5">
                  {dueOrOverdueItems.slice(0, 4).map((eq) => {
                    const isOverdue =
                      getMaintenanceStatus(eq.nextServiceDate, todayKey) === 'overdue';
                    return (
                      <li
                        key={eq.id}
                        className="rounded-xl bg-[#0B0E14]/80 border border-[#263042] px-3 py-2 flex items-center justify-between gap-2 text-[12.5px]"
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-extrabold text-white">
                            {eq.equipmentName}
                          </span>
                          <span className="text-[#94A3B8]"> • {eq.serviceType}</span>
                        </div>
                        <span
                          className={`ltr-num shrink-0 rounded-md px-2 py-0.5 text-[11px] font-black ${
                            isOverdue
                              ? 'bg-[#DC2626]/20 text-red-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {eq.nextServiceDate}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <button
                  id="reminder-open-maintenance-btn"
                  type="button"
                  onClick={() => setActiveTab('maintenance')}
                  className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B0E14] py-2.5 px-4 flex items-center justify-center gap-2 font-black text-[13px] transition-colors cursor-pointer"
                >
                  <Wrench className="w-4 h-4" />
                  <span>فتح صيانة المعدات • Open Equipment Maintenance</span>
                </button>
              </section>
            )}

          {activeTab === 'queue' && (
            <>
              <PaymentVerificationSection bookings={bookings} />

              {/* Operations Tiles: Storage Management, Equipment Maintenance & Payroll */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Storage Management Tile */}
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
                      <BilingualLabel ar="إدارة المخزون" en="Storage Management" size="sm" />
                      <span className="text-[11.5px] font-semibold text-[#94A3B8] mt-0.5 truncate">
                        <span className="ltr-num font-extrabold text-white">{inventoryTotal}</span>{' '}
                        خامات مسجلة
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {lowStockCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626]/20 border border-[#DC2626]/55 px-2 py-0.5 text-[11px] font-extrabold text-red-300">
                        <AlertTriangle className="w-3 h-3 text-[#DC2626]" />
                        <span className="ltr-num">{lowStockCount}</span>
                      </span>
                    )}
                    <ChevronLeft className="w-4 h-4 text-[#94A3B8]" />
                  </div>
                </button>

                {/* Equipment Maintenance Tile */}
                <button
                  id="owner-maintenance-tile"
                  type="button"
                  onClick={() => setActiveTab('maintenance')}
                  className={`w-full rounded-2xl p-4 border text-start flex items-center justify-between gap-3 transition-all cursor-pointer ${
                    maintenanceDueCount > 0
                      ? 'bg-[#1D1A12] border-amber-400/55 hover:border-amber-400'
                      : 'carz-card hover:border-[#38BDF8]/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                        maintenanceDueCount > 0
                          ? 'bg-amber-500/20 border-amber-400/45 text-amber-300'
                          : 'bg-[#38BDF8]/15 border-[#38BDF8]/35 text-[#38BDF8]'
                      }`}
                    >
                      <Wrench className="w-5 h-5" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <BilingualLabel
                        ar="صيانة المعدات"
                        en="Equipment Maintenance"
                        size="sm"
                      />
                      <span className="text-[11.5px] font-semibold text-[#94A3B8] mt-0.5 truncate">
                        <span className="ltr-num font-extrabold text-white">
                          {equipmentTotal}
                        </span>{' '}
                        معدات مسجلة
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {maintenanceDueCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/55 px-2 py-0.5 text-[11px] font-extrabold text-amber-300">
                        <AlertTriangle className="w-3 h-3 text-amber-400" />
                        <span className="ltr-num">{maintenanceDueCount}</span>
                      </span>
                    )}
                    <ChevronLeft className="w-4 h-4 text-[#94A3B8]" />
                  </div>
                </button>

                {/* Payroll Tile */}
                <button
                  id="owner-payroll-tile"
                  type="button"
                  onClick={() => setActiveTab('payroll')}
                  className="w-full rounded-2xl p-4 carz-card hover:border-[#10B981]/55 text-start flex items-center justify-between gap-3 transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981] flex items-center justify-center shrink-0">
                      <Banknote className="w-5 h-5" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <BilingualLabel ar="الرواتب والسلف" en="Payroll" size="sm" />
                      <span className="ltr-num text-[12px] font-extrabold text-[#10B981] mt-0.5 truncate">
                        {payrollSummary.totalNetRemaining.toLocaleString('en-US')} EGP{' '}
                        <span className="text-[#94A3B8] font-semibold">due</span>
                      </span>
                    </div>
                  </div>

                  <ChevronLeft className="w-4 h-4 text-[#94A3B8] shrink-0" />
                </button>
              </div>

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

          {activeTab === 'maintenance' && (
            <MaintenanceTab
              items={equipmentItems}
              dueCount={maintenanceDueCount}
              todayKey={todayKey}
              loading={equipmentLoading}
              onBack={() => setActiveTab('queue')}
            />
          )}

          {activeTab === 'payroll' && (
            <PayrollTab
              records={payrollRecords}
              summary={payrollSummary}
              loading={payrollLoading}
              onBack={() => setActiveTab('queue')}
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
