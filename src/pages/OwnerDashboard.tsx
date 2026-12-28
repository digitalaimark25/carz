import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  BarChart3,
  CalendarClock,
  Car,
  Coffee,
  Languages,
  LogOut,
  Package,
  SlidersHorizontal,
  Star,
  Tag,
  UserCog,
  Wrench,
  X,
} from 'lucide-react';
import { BilingualLabel } from '../components/BilingualLabel';
import { CounterQueueView } from '../components/counter/CounterQueueView';
import { CafeMenuTab } from '../components/owner/CafeMenuTab';
import { DiscountsTab } from '../components/owner/DiscountsTab';
import { MaintenanceTab } from '../components/owner/MaintenanceTab';
import { PaymentVerificationSection } from '../components/owner/PaymentVerificationSection';
import { PayrollTab } from '../components/owner/PayrollTab';
import { ReportsTab } from '../components/owner/ReportsTab';
import { ReviewsSection } from '../components/owner/ReviewsSection';
import { ServicesTab } from '../components/owner/ServicesTab';
import { SlotsTab } from '../components/owner/SlotsTab';
import { StorageTab } from '../components/owner/StorageTab';
import { TeamRolesTab } from '../components/owner/TeamRolesTab';
import { useAuth } from '../context/useAuth';
import { useAllBookings } from '../hooks/useBookings';
import { useCafeMenu, useCafeOrders } from '../hooks/useCafe';
import { useDiscounts } from '../hooks/useDiscounts';
import {
  getMaintenanceStatus,
  useEquipmentMaintenance,
} from '../hooks/useEquipmentMaintenance';
import { useInventory } from '../hooks/useInventory';
import { usePayroll } from '../hooks/usePayroll';
import { useServices } from '../hooks/useServices';
import { useBlockedDay, useSlotConfig } from '../hooks/useSlotConfig';
import { useTeamRoles } from '../hooks/useTeamRoles';
import { getCairoDateKey, getCairoDayBoundaryMs } from '../lib/storeInfo';

type OwnerSection =
  | 'hub'
  | 'reports'
  | 'slots'
  | 'queue'
  | 'cafe'
  | 'team'
  | 'payroll'
  | 'storage'
  | 'maintenance'
  | 'reviews'
  | 'services'
  | 'discounts';

type OwnerLang = 'ar' | 'en';

interface HubTileConfig {
  id: Exclude<OwnerSection, 'hub'>;
  ar: string;
  en: string;
  subtitleAr: string;
  subtitleEn: string;
  icon: typeof Car;
  iconBgClass: string;
  iconTextClass: string;
  borderHoverClass: string;
  badgeText?: string | number | null;
  badgeTone?: 'red' | 'amber' | 'sky' | 'emerald';
}

const VALID_SECTIONS = new Set<OwnerSection>([
  'hub',
  'reports',
  'slots',
  'queue',
  'cafe',
  'team',
  'payroll',
  'storage',
  'maintenance',
  'reviews',
  'services',
  'discounts',
]);

const BADGE_CLASSES: Record<NonNullable<HubTileConfig['badgeTone']>, string> = {
  red: 'bg-[#DC2626] text-white',
  amber: 'bg-amber-400 text-[#0B0E14]',
  sky: 'bg-[#38BDF8] text-[#0B0E14]',
  emerald: 'bg-[#10B981] text-[#0B0E14]',
};

const LANG_STORAGE_KEY = 'carz_owner_lang';

export function OwnerDashboard() {
  const { profile, signOut } = useAuth();
  const [activeSection, setActiveSection] = useState<OwnerSection>('hub');
  const [lang, setLang] = useState<OwnerLang>(() => {
    try {
      return localStorage.getItem(LANG_STORAGE_KEY) === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });
  const [reminderDismissed, setReminderDismissed] = useState(false);

  const scrollRef = useRef<HTMLElement>(null);
  const hasPushedHistoryRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const isAr = lang === 'ar';

  const toggleLang = () => {
    setLang((prev) => {
      const next: OwnerLang = prev === 'ar' ? 'en' : 'ar';
      try {
        localStorage.setItem(LANG_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Data hooks (all existing Owner Dashboard modules preserved)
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
    lowStockCount,
    totalInventoryValue,
    loading: inventoryLoading,
  } = useInventory(true);

  const {
    items: equipmentItems,
    dueOrOverdueItems,
    dueCount: maintenanceDueCount,
    todayKey,
    loading: equipmentLoading,
  } = useEquipmentMaintenance(true);

  const {
    records: payrollRecords,
    summary: payrollSummary,
    loading: payrollLoading,
  } = usePayroll(true);

  const {
    items: cafeMenuItems,
    activeCount: cafeActiveCount,
    loading: cafeMenuLoading,
  } = useCafeMenu(true);

  const { orders: cafeOrders } = useCafeOrders(true);

  const {
    users: allManagedUsers,
    washStaff,
    cafeStaff,
    subOwners,
    activeTeamCount,
    loading: teamLoading,
  } = useTeamRoles(true);

  const {
    config: slotConfig,
    activeBaysCount,
    hourlySlots,
    loading: slotConfigLoading,
  } = useSlotConfig(true);
  const { blockedDay: todayBlockedDay } = useBlockedDay(todayKey, true);

  const [cairoTodayKey] = useState(() => getCairoDateKey(new Date()));

  const todayBlockedAlert =
    todayBlockedDay.isFullDayBlocked ||
    todayBlockedDay.blockedHours.length > 0 ||
    activeBaysCount === 0;

  const pendingPaymentsCount = useMemo(
    () => bookings.filter((b) => b.paymentStatus === 'pending_verification').length,
    [bookings]
  );

  const snapshot = useMemo(() => {
    const startMs = getCairoDayBoundaryMs(cairoTodayKey, false);
    const endMs = getCairoDayBoundaryMs(cairoTodayKey, true);

    let washToday = 0;
    let ratingSum = 0;
    let ratingCount = 0;

    for (const b of bookings) {
      if (b.ratingSubmitted && typeof b.rating === 'number' && b.rating >= 1) {
        ratingSum += b.rating;
        ratingCount += 1;
      }
      if (b.status !== 'cancelled' && (b.status === 'completed' || b.paymentStatus === 'paid')) {
        const ts = b.paymentConfirmedAt ?? b.created_at ?? b.updated_at;
        const ms =
          ts && typeof ts.toDate === 'function'
            ? ts.toDate().getTime()
            : b.slot_date
              ? getCairoDayBoundaryMs(b.slot_date, false) + 12 * 3600_000
              : -1;
        if (ms >= startMs && ms <= endMs) {
          washToday += b.total_price;
        }
      }
    }

    let cafeToday = 0;
    for (const o of cafeOrders) {
      if (o.status !== 'delivered') continue;
      const ts = o.createdAt ?? o.updatedAt;
      if (!ts || typeof ts.toDate !== 'function') continue;
      const ms = ts.toDate().getTime();
      if (ms >= startMs && ms <= endMs) {
        cafeToday += o.totalAmount;
      }
    }

    return {
      todayRevenue: washToday + cafeToday,
      avgRating: ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : null,
      ratingCount,
    };
  }, [bookings, cafeOrders, cairoTodayKey]);

  const staffNameSuggestions = useMemo(
    () =>
      Array.from(
        new Set(
          [...washStaff, ...cafeStaff]
            .map((u) => u.fullName?.trim())
            .filter((n): n is string => Boolean(n))
        )
      ),
    [washStaff, cafeStaff]
  );

  // Safe History Integration (NEVER calls reload() or history.back() from hub)
  const openSection = useCallback((section: Exclude<OwnerSection, 'hub'>) => {
    touchStartRef.current = null;
    setActiveSection(section);
    try {
      if (!hasPushedHistoryRef.current) {
        window.history.pushState({ ownerSection: section }, '');
        hasPushedHistoryRef.current = true;
      } else {
        window.history.replaceState({ ownerSection: section }, '');
      }
    } catch {
      hasPushedHistoryRef.current = false;
    }
  }, []);

  const goBackToHub = useCallback(() => {
    touchStartRef.current = null;
    setActiveSection('hub');
    if (hasPushedHistoryRef.current) {
      hasPushedHistoryRef.current = false;
      try {
        window.history.replaceState({ ownerSection: 'hub' }, '');
      } catch {
        // ignore history API errors
      }
    }
  }, []);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      touchStartRef.current = null;
      const next = (event.state as { ownerSection?: string } | null)?.ownerSection;
      if (next && VALID_SECTIONS.has(next as OwnerSection) && next !== 'hub') {
        setActiveSection(next as OwnerSection);
        hasPushedHistoryRef.current = true;
      } else {
        setActiveSection('hub');
        hasPushedHistoryRef.current = false;
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Scroll smoothly to top on every section switch (reset touch ref too)
  useEffect(() => {
    touchStartRef.current = null;
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSection]);

  const isInsideHorizontalScroller = (target: EventTarget | null): boolean => {
    if (!(target instanceof Element)) return false;
    let node: Element | null = target;
    while (node && node !== scrollRef.current) {
      if (
        node.tagName === 'TABLE' ||
        node.tagName === 'INPUT' ||
        node.tagName === 'SELECT' ||
        node.tagName === 'TEXTAREA' ||
        node.classList.contains('overflow-x-auto') ||
        node.classList.contains('slot-scroll-strip')
      ) {
        return true;
      }
      const style = window.getComputedStyle(node);
      if (
        (style.overflowX === 'auto' || style.overflowX === 'scroll') &&
        node.scrollWidth > node.clientWidth + 1
      ) {
        return true;
      }
      node = node.parentElement;
    }
    return false;
  };

  // Strict single-edge, single-direction swipe-back (ONLY when activeSection !== 'hub')
  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (activeSection === 'hub' || e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    if (isInsideHorizontalScroller(e.target)) {
      touchStartRef.current = null;
      return;
    }
    const touch = e.touches[0];
    const startX = touch.clientX;
    const startY = touch.clientY;
    const isLeadingEdge = isAr
      ? startX >= window.innerWidth - 28
      : startX <= 28;

    if (!isLeadingEdge) {
      touchStartRef.current = null;
      return;
    }
    touchStartRef.current = { x: startX, y: startY };
  };

  const handleTouchCancel = () => {
    touchStartRef.current = null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || activeSection === 'hub' || e.changedTouches.length !== 1) return;

    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;

    const meetsDirection = isAr ? deltaX <= -80 : deltaX >= 80;
    const isHorizontallyDominant =
      Math.abs(deltaY) < 40 && Math.abs(deltaX) > Math.abs(deltaY) * 2;

    if (meetsDirection && isHorizontallyDominant) {
      goBackToHub();
    }
  };

  const activeDiscountsCount = useMemo(
    () => discounts.filter((d) => d.active).length,
    [discounts]
  );

  const hubTiles: HubTileConfig[] = [
    {
      id: 'reports',
      ar: 'التقارير المالية',
      en: 'Financial Reports',
      subtitleAr: 'سجل العمليات، التعديل، والتصدير',
      subtitleEn: 'Audit log, edits & exports',
      icon: BarChart3,
      iconBgClass: 'bg-[#10B981]/18 border-[#10B981]/40',
      iconTextClass: 'text-[#10B981]',
      borderHoverClass: 'hover:border-[#10B981]/55',
      badgeText: pendingPaymentsCount > 0 ? pendingPaymentsCount : null,
      badgeTone: 'red',
    },
    {
      id: 'queue',
      ar: 'حجوزات المغسلة',
      en: 'Live Wash Bookings',
      subtitleAr: `${waitingCount} انتظار • ${washingCount} قيد الغسيل`,
      subtitleEn: `${waitingCount} waiting • ${washingCount} washing`,
      icon: Car,
      iconBgClass: 'bg-[#38BDF8]/18 border-[#38BDF8]/40',
      iconTextClass: 'text-[#38BDF8]',
      borderHoverClass: 'hover:border-[#38BDF8]/55',
      badgeText: activeQueue.length > 0 ? activeQueue.length : null,
      badgeTone: 'sky',
    },
    {
      id: 'slots',
      ar: 'إدارة المواعيد والأماكن',
      en: 'Slots Management',
      subtitleAr: `${activeBaysCount} أماكن نشطة • فتح وإغلاق`,
      subtitleEn: `${activeBaysCount} active bays • block hours`,
      icon: CalendarClock,
      iconBgClass: 'bg-indigo-500/20 border-indigo-400/45',
      iconTextClass: 'text-indigo-300',
      borderHoverClass: 'hover:border-indigo-400/60',
      badgeText: todayBlockedAlert ? '!' : null,
      badgeTone: 'red',
    },
    {
      id: 'cafe',
      ar: 'الكافيه والمنيو',
      en: 'Cafe Menu & Orders',
      subtitleAr: `${cafeActiveCount} صنف متاح للطلب`,
      subtitleEn: `${cafeActiveCount} active menu items`,
      icon: Coffee,
      iconBgClass: 'bg-amber-500/20 border-amber-400/45',
      iconTextClass: 'text-amber-300',
      borderHoverClass: 'hover:border-amber-400/60',
      badgeText: cafeActiveCount > 0 ? cafeActiveCount : null,
      badgeTone: 'amber',
    },
    {
      id: 'team',
      ar: 'الموظفين والصلاحيات',
      en: 'Team & Sub-Owners',
      subtitleAr: `${washStaff.length} مغسلة • ${cafeStaff.length} كافيه • ${subOwners.length} شريك`,
      subtitleEn: `${washStaff.length} wash • ${cafeStaff.length} cafe • ${subOwners.length} partner`,
      icon: UserCog,
      iconBgClass: 'bg-violet-500/20 border-violet-400/45',
      iconTextClass: 'text-violet-300',
      borderHoverClass: 'hover:border-violet-400/60',
      badgeText: activeTeamCount > 0 ? activeTeamCount : null,
      badgeTone: 'sky',
    },
    {
      id: 'payroll',
      ar: 'الرواتب والسلف',
      en: 'Payroll & Advances',
      subtitleAr: `${Math.round(payrollSummary.totalNetRemaining).toLocaleString('en-US')} EGP متبقي`,
      subtitleEn: `${Math.round(payrollSummary.totalNetRemaining).toLocaleString('en-US')} EGP remaining`,
      icon: Banknote,
      iconBgClass: 'bg-teal-500/20 border-teal-400/45',
      iconTextClass: 'text-teal-300',
      borderHoverClass: 'hover:border-teal-400/60',
      badgeText: payrollRecords.length > 0 ? payrollRecords.length : null,
      badgeTone: 'emerald',
    },
    {
      id: 'storage',
      ar: 'المخزون',
      en: 'Inventory',
      subtitleAr: `${Math.round(totalInventoryValue).toLocaleString('en-US')} EGP • ${inventoryItems.length} صنف`,
      subtitleEn: `${Math.round(totalInventoryValue).toLocaleString('en-US')} EGP • ${inventoryItems.length} items`,
      icon: Package,
      iconBgClass: 'bg-orange-500/20 border-orange-400/45',
      iconTextClass: 'text-orange-300',
      borderHoverClass: 'hover:border-orange-400/60',
      badgeText: lowStockCount > 0 ? lowStockCount : null,
      badgeTone: 'amber',
    },
    {
      id: 'maintenance',
      ar: 'صيانة المعدات',
      en: 'Equipment Maintenance',
      subtitleAr:
        maintenanceDueCount > 0
          ? `${maintenanceDueCount} صيانة مستحقة أو قريبة`
          : `${equipmentItems.length} معدة مسجلة`,
      subtitleEn:
        maintenanceDueCount > 0
          ? `${maintenanceDueCount} due or overdue`
          : `${equipmentItems.length} tracked units`,
      icon: Wrench,
      iconBgClass: 'bg-rose-500/20 border-rose-400/45',
      iconTextClass: 'text-rose-300',
      borderHoverClass: 'hover:border-rose-400/60',
      badgeText: maintenanceDueCount > 0 ? maintenanceDueCount : null,
      badgeTone: 'red',
    },
    {
      id: 'reviews',
      ar: 'آراء العملاء',
      en: 'Customer Reviews',
      subtitleAr:
        snapshot.avgRating !== null
          ? `${snapshot.avgRating.toFixed(1)} ★ من ${snapshot.ratingCount} تقييم`
          : 'لا توجد تقييمات بعد',
      subtitleEn:
        snapshot.avgRating !== null
          ? `${snapshot.avgRating.toFixed(1)} ★ across ${snapshot.ratingCount} reviews`
          : 'No reviews yet',
      icon: Star,
      iconBgClass: 'bg-yellow-500/20 border-yellow-400/45',
      iconTextClass: 'text-yellow-300',
      borderHoverClass: 'hover:border-yellow-400/60',
      badgeText: snapshot.ratingCount > 0 ? snapshot.ratingCount : null,
      badgeTone: 'amber',
    },
    {
      id: 'services',
      ar: 'الخدمات والأسعار',
      en: 'Wash Services',
      subtitleAr: `${mainServices.length} أساسية • ${addonServices.length} إضافات`,
      subtitleEn: `${mainServices.length} main • ${addonServices.length} add-ons`,
      icon: SlidersHorizontal,
      iconBgClass: 'bg-cyan-500/20 border-cyan-400/45',
      iconTextClass: 'text-cyan-300',
      borderHoverClass: 'hover:border-cyan-400/60',
    },
    {
      id: 'discounts',
      ar: 'أكواد الخصم',
      en: 'Discount Codes',
      subtitleAr: `${activeDiscountsCount} كود نشط`,
      subtitleEn: `${activeDiscountsCount} active codes`,
      icon: Tag,
      iconBgClass: 'bg-pink-500/20 border-pink-400/45',
      iconTextClass: 'text-pink-300',
      borderHoverClass: 'hover:border-pink-400/60',
      badgeText: activeDiscountsCount > 0 ? activeDiscountsCount : null,
      badgeTone: 'emerald',
    },
  ];

  const activeTile =
    activeSection === 'hub'
      ? null
      : (hubTiles.find((t) => t.id === activeSection) ?? null);

  const BackArrowIcon = isAr ? ArrowRight : ArrowLeft;
  const ownerDisplayName = profile?.full_name?.trim() || (isAr ? 'المالك' : 'Owner');

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="app-viewport bg-[#0B0E14] text-white flex flex-col overflow-hidden"
    >
      {/* Top Navigation Bar: Compact Hub Header OR Sticky Module Back Header */}
      <header className="shrink-0 z-30 bg-[#0B0E14]/95 backdrop-blur-md border-b border-[#263042] pt-[env(safe-area-inset-top)] print:hidden">
        {activeSection === 'hub' ? (
          <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/logo.png"
                alt="Carz"
                className="h-[38px] w-auto object-contain select-none shrink-0"
              />
              <div className="h-6 w-px bg-[#263042] shrink-0" />
              <div className="min-w-0">
                <h1 className="text-[14.5px] sm:text-[16px] font-extrabold text-white leading-tight truncate">
                  {isAr ? `أهلاً، ${ownerDisplayName}` : `Welcome, ${ownerDisplayName}`}
                </h1>
                <p className="text-[10.5px] font-semibold text-[#38BDF8]/85 truncate">
                  {isAr ? 'مركز إدارة Carz • Owner Hub' : 'Carz Management • مركز الإدارة'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                id="owner-lang-toggle-btn"
                type="button"
                onClick={toggleLang}
                aria-label="Toggle language"
                className="rounded-xl bg-[#141923] border border-[#263042] hover:border-[#38BDF8]/60 text-[#E2E8F0] px-2.5 py-2 flex items-center gap-1.5 text-[11.5px] font-black transition-colors cursor-pointer"
              >
                <Languages className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                <span className="ltr-num">{isAr ? 'EN' : 'AR'}</span>
              </button>

              <button
                id="owner-logout-btn"
                type="button"
                onClick={() => void signOut()}
                aria-label={isAr ? 'خروج' : 'Log Out'}
                title={isAr ? 'خروج / Log Out' : 'Log Out / خروج'}
                className="rounded-xl bg-[#141923] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 px-3 py-2 flex items-center gap-1.5 text-[12px] font-extrabold transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline text-white">
                  {isAr ? 'خروج' : 'Log Out'}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-5xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2.5">
            <button
              id="owner-back-to-hub-btn"
              type="button"
              onClick={goBackToHub}
              className="rounded-xl bg-[#141923] hover:bg-[#1E2738] border border-[#263042] hover:border-[#38BDF8]/55 px-3 py-2 flex items-center gap-1.5 text-[13px] font-black text-white transition-colors shrink-0 cursor-pointer active:scale-[0.97]"
            >
              <BackArrowIcon className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <span>{isAr ? 'رجوع' : 'Back'}</span>
            </button>

            {activeTile && (
              <div className="flex items-center gap-2 min-w-0 flex-1 justify-center">
                <span
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${activeTile.iconBgClass} ${activeTile.iconTextClass}`}
                >
                  <activeTile.icon className="w-4 h-4" />
                </span>
                <div className="min-w-0 text-start">
                  <h1 className="text-[14px] sm:text-[15.5px] font-black text-white leading-tight truncate">
                    {isAr ? activeTile.ar : activeTile.en}
                  </h1>
                  <p className="text-[10px] font-semibold text-[#94A3B8] leading-tight truncate">
                    {isAr ? activeTile.en : activeTile.ar}
                  </p>
                </div>
              </div>
            )}

            <button
              id="owner-module-logout-btn"
              type="button"
              onClick={() => void signOut()}
              aria-label={isAr ? 'خروج' : 'Log Out'}
              title={isAr ? 'خروج / Log Out' : 'Log Out / خروج'}
              className="rounded-xl bg-[#141923] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 p-2 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </header>

      {/* Full-Viewport Scrollable Body (NO Bottom Navigation Bar; swipe listeners detached on Hub) */}
      <main
        ref={scrollRef}
        onTouchStart={activeSection !== 'hub' ? handleTouchStart : undefined}
        onTouchEnd={activeSection !== 'hub' ? handleTouchEnd : undefined}
        onTouchCancel={activeSection !== 'hub' ? handleTouchCancel : undefined}
        className="flex-1 min-h-0 app-scroll"
      >
        <div className="max-w-5xl w-full mx-auto px-4 pt-4 sm:pt-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col gap-5">
          {/* Dismissible Top Equipment Maintenance Reminder Banner */}
          {!reminderDismissed &&
            maintenanceDueCount > 0 &&
            activeSection !== 'maintenance' && (
              <section
                id="owner-maintenance-reminder-banner"
                role="alert"
                className="rounded-2xl p-4 bg-[#1D1612] border border-amber-400/55 shadow-[0_10px_28px_-14px_rgba(245,158,11,0.45)] flex flex-col gap-3 print:hidden"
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
                  onClick={() => openSection('maintenance')}
                  className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B0E14] py-2.5 px-4 flex items-center justify-center gap-2 font-black text-[13px] transition-colors cursor-pointer"
                >
                  <Wrench className="w-4 h-4" />
                  <span>
                    {isAr
                      ? 'فتح صيانة المعدات • Open Maintenance'
                      : 'Open Equipment Maintenance • فتح الصيانة'}
                  </span>
                </button>
              </section>
            )}

          {/* FULL-SCREEN OWNER HUB LANDING VIEW */}
          {activeSection === 'hub' && (
            <>
              {/* Mini 3-Stat Snapshot Strip */}
              <section
                aria-label="Today Snapshot"
                className="grid grid-cols-3 gap-2.5 sm:gap-3.5"
              >
                <button
                  type="button"
                  onClick={() => openSection('reports')}
                  className="rounded-2xl p-3 sm:p-4 bg-[#10221D] border border-[#10B981]/45 hover:border-[#10B981] text-start transition-all active:scale-[0.98] cursor-pointer flex flex-col gap-1 min-w-0"
                >
                  <span className="text-[10.5px] sm:text-[11.5px] font-bold text-[#10B981] truncate">
                    {isAr ? 'إيرادات اليوم' : "Today's Revenue"}
                  </span>
                  <span className="ltr-num text-[17px] sm:text-[22px] font-black text-white leading-tight truncate">
                    {snapshot.todayRevenue.toLocaleString('en-US')}{' '}
                    <span className="text-[10.5px] font-bold text-[#10B981]">EGP</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openSection('queue')}
                  className="rounded-2xl p-3 sm:p-4 bg-[#131C2B] border border-[#38BDF8]/45 hover:border-[#38BDF8] text-start transition-all active:scale-[0.98] cursor-pointer flex flex-col gap-1 min-w-0"
                >
                  <span className="text-[10.5px] sm:text-[11.5px] font-bold text-[#38BDF8] truncate">
                    {isAr ? 'غسيل نشط' : 'Active Washes'}
                  </span>
                  <span className="ltr-num text-[17px] sm:text-[22px] font-black text-white leading-tight">
                    {activeQueue.length}{' '}
                    <span className="text-[10.5px] font-bold text-[#94A3B8]">
                      ({completedTodayCount} ✓)
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openSection('reviews')}
                  className="rounded-2xl p-3 sm:p-4 bg-[#1D1810] border border-amber-400/45 hover:border-amber-400 text-start transition-all active:scale-[0.98] cursor-pointer flex flex-col gap-1 min-w-0"
                >
                  <span className="text-[10.5px] sm:text-[11.5px] font-bold text-amber-300 truncate">
                    {isAr ? 'تقييم العملاء' : 'Avg Rating'}
                  </span>
                  <span className="ltr-num text-[17px] sm:text-[22px] font-black text-white leading-tight inline-flex items-center gap-1">
                    {snapshot.avgRating !== null ? snapshot.avgRating.toFixed(1) : '—'}
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400 shrink-0" />
                  </span>
                </button>
              </section>

              {/* Full-Screen Owner Tile Grid */}
              <section
                aria-label="Owner Modules"
                className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5"
              >
                {hubTiles.map((tile) => {
                  const Icon = tile.icon;
                  return (
                    <button
                      key={tile.id}
                      id={`owner-tile-${tile.id}`}
                      type="button"
                      onClick={() => openSection(tile.id)}
                      className={`group relative rounded-2xl p-4 bg-[#141923] border border-[#263042] ${tile.borderHoverClass} text-start flex flex-col justify-between gap-3.5 min-h-[144px] shadow-[0_10px_28px_-18px_rgba(0,0,0,0.8)] transition-all active:scale-[0.98] cursor-pointer`}
                    >
                      {/* Top row: colored icon badge + optional live badge pill */}
                      <div className="flex items-start justify-between gap-2 w-full">
                        <div
                          className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${tile.iconBgClass} ${tile.iconTextClass}`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>

                        {tile.badgeText !== null && tile.badgeText !== undefined && (
                          <span
                            className={`ltr-num min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-black flex items-center justify-center shadow-sm ${
                              BADGE_CLASSES[tile.badgeTone ?? 'sky']
                            }`}
                          >
                            {tile.badgeText}
                          </span>
                        )}
                      </div>

                      {/* Title + secondary language + 1-line subtitle */}
                      <div className="flex flex-col gap-0.5 min-w-0 w-full">
                        <h2 className="text-[14.5px] sm:text-[15px] font-black text-white leading-snug">
                          {isAr ? tile.ar : tile.en}
                        </h2>
                        <span
                          dir={isAr ? 'ltr' : 'rtl'}
                          className={`text-[10.5px] font-semibold text-[#94A3B8] leading-tight truncate ${
                            isAr ? 'text-start' : 'text-start'
                          }`}
                        >
                          {isAr ? tile.en : tile.ar}
                        </span>
                        <p className="text-[11px] font-semibold text-[#CBD5E1]/75 leading-tight truncate mt-1">
                          {isAr ? tile.subtitleAr : tile.subtitleEn}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </section>
            </>
          )}

          {/* FULL-SCREEN ACTIVE MODULE VIEWS */}
          {activeSection === 'queue' && (
            <>
              <PaymentVerificationSection bookings={bookings} />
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

          {activeSection === 'reports' && (
            <>
              <PaymentVerificationSection bookings={bookings} />
              <ReportsTab
                bookings={bookings}
                cafeOrders={cafeOrders}
                loading={bookingsLoading}
                staffNameSuggestions={staffNameSuggestions}
              />
            </>
          )}

          {activeSection === 'slots' && (
            <SlotsTab
              config={slotConfig}
              activeBaysCount={activeBaysCount}
              hourlySlots={hourlySlots}
              loading={slotConfigLoading}
            />
          )}

          {activeSection === 'cafe' && (
            <CafeMenuTab
              items={cafeMenuItems}
              activeCount={cafeActiveCount}
              loading={cafeMenuLoading}
            />
          )}

          {activeSection === 'team' && (
            <TeamRolesTab
              users={allManagedUsers}
              washStaff={washStaff}
              cafeStaff={cafeStaff}
              subOwners={subOwners}
              loading={teamLoading}
            />
          )}

          {activeSection === 'storage' && (
            <StorageTab
              items={inventoryItems}
              lowStockCount={lowStockCount}
              loading={inventoryLoading}
            />
          )}

          {activeSection === 'maintenance' && (
            <MaintenanceTab
              items={equipmentItems}
              dueCount={maintenanceDueCount}
              todayKey={todayKey}
              loading={equipmentLoading}
            />
          )}

          {activeSection === 'payroll' && (
            <PayrollTab
              records={payrollRecords}
              summary={payrollSummary}
              loading={payrollLoading}
            />
          )}

          {activeSection === 'reviews' && (
            <ReviewsSection bookings={bookings} loading={bookingsLoading} />
          )}

          {activeSection === 'services' && (
            <ServicesTab
              mainServices={mainServices}
              addonServices={addonServices}
              loading={servicesLoading}
            />
          )}

          {activeSection === 'discounts' && (
            <DiscountsTab discounts={discounts} loading={discountsLoading} />
          )}
        </div>
      </main>
    </div>
  );
}
