import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Car,
  Coffee,
  Eye,
  Footprints,
  Loader2,
  Lock,
  LogOut,
  Package,
  ReceiptText,
  Smartphone,
  Star,
  Store,
  Users,
  Wrench,
} from 'lucide-react';
import { BilingualLabel } from '../components/BilingualLabel';
import { ReportDateFilter } from '../components/shared/ReportDateFilter';
import {
  resolveReportDateRange,
  type ReportRangeMode,
} from '../lib/reportDateRange';
import { useAuth } from '../context/useAuth';
import { useAllBookings } from '../hooks/useBookings';
import { useCafeOrders } from '../hooks/useCafe';
import { useInventory } from '../hooks/useInventory';
import {
  getPayrollTotals,
  STAFF_SUBROLE_META,
  usePayroll,
} from '../hooks/usePayroll';
import {
  formatDateTimeCairo,
  getCairoDateKey,
  getCairoDayBoundaryMs,
} from '../lib/storeInfo';
import type {
  Booking,
  BookingSource,
  CafeOrder,
  PaymentMethod,
  SubOwnerPermissions,
} from '../types';

type DepartmentFilter = 'all' | 'car_wash' | 'cafe';

const EMPTY_PERMS: SubOwnerPermissions = {
  viewTotalSummary: false,
  viewWashReports: false,
  viewCafeReports: false,
  viewTransactionLog: false,
  viewPayrollSummary: false,
  viewInventoryValue: false,
};

const SOURCE_LABELS: Record<
  BookingSource,
  { ar: string; en: string; badgeClass: string; icon: typeof Smartphone }
> = {
  online_booking: {
    ar: 'أونلاين',
    en: 'Online',
    badgeClass: 'bg-[#38BDF8]/12 border-[#38BDF8]/35 text-[#38BDF8]',
    icon: Smartphone,
  },
  walk_in: {
    ar: 'مباشر',
    en: 'Walk-in',
    badgeClass: 'bg-[#1A2233] border-[#2D3B52] text-[#CBD5E1]',
    icon: Footprints,
  },
  service_center: {
    ar: 'مركز الصيانة',
    en: 'Service Center',
    badgeClass: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
    icon: Wrench,
  },
};

function isConfirmedWashBooking(booking: Booking): boolean {
  return (
    booking.status !== 'cancelled' &&
    (booking.status === 'completed' || booking.paymentStatus === 'paid')
  );
}

function getBookingRevenueDate(booking: Booking): Date | null {
  const ts = booking.paymentConfirmedAt ?? booking.created_at ?? booking.updated_at;
  if (ts && typeof ts.toDate === 'function') return ts.toDate();
  if (booking.slot_date) {
    return new Date(getCairoDayBoundaryMs(booking.slot_date, false) + 12 * 3600_000);
  }
  return null;
}

function getBookingActivityMs(booking: Booking): number | null {
  const ts = booking.created_at ?? booking.paymentConfirmedAt ?? booking.updated_at;
  if (ts && typeof ts.toDate === 'function') return ts.toDate().getTime();
  if (booking.slot_date) {
    return getCairoDayBoundaryMs(booking.slot_date, false) + 12 * 3600_000;
  }
  return null;
}

function getCafeOrderDate(order: CafeOrder): Date | null {
  const ts = order.createdAt ?? order.updatedAt;
  if (ts && typeof ts.toDate === 'function') return ts.toDate();
  return null;
}

function formatPaymentMethod(
  method?: PaymentMethod | null,
  cafeOption?: string | null
): { ar: string; en: string } {
  if (method === 'instapay') return { ar: 'إنستاباي', en: 'InstaPay' };
  if (method === 'vodafone_cash') return { ar: 'فودافون كاش', en: 'Vodafone Cash' };
  if (cafeOption === 'add_to_wash_bill') return { ar: 'حساب الغسلة', en: 'Wash Bill' };
  return { ar: 'كاش', en: 'Cash' };
}

export function SubOwnerDashboard() {
  const { profile, signOut } = useAuth();
  const perms: SubOwnerPermissions = profile?.subOwnerPermissions ?? EMPTY_PERMS;

  const needBookings =
    perms.viewTotalSummary || perms.viewWashReports || perms.viewTransactionLog;
  const needCafe =
    perms.viewTotalSummary || perms.viewCafeReports || perms.viewTransactionLog;

  const { bookings, loading: bookingsLoading } = useAllBookings(needBookings);
  const { orders: cafeOrders, loading: cafeLoading } = useCafeOrders(needCafe);
  const {
    records: payrollRecords,
    summary: payrollSummary,
    loading: payrollLoading,
  } = usePayroll(perms.viewPayrollSummary);
  const {
    items: inventoryItems,
    lowStockCount,
    totalInventoryValue,
    loading: inventoryLoading,
  } = useInventory(perms.viewInventoryValue);

  const [todayKey] = useState(() => getCairoDateKey(new Date()));
  const [mode, setMode] = useState<ReportRangeMode>('today');
  const [customStart, setCustomStart] = useState<string>(todayKey);
  const [customEnd, setCustomEnd] = useState<string>(todayKey);
  const [departmentFilter, setDepartmentFilter] = useState<DepartmentFilter>('all');

  const range = useMemo(
    () => resolveReportDateRange(mode, todayKey, customStart, customEnd),
    [mode, todayKey, customStart, customEnd]
  );

  const stats = useMemo(() => {
    const inRange = (ms: number | null) =>
      ms !== null && ms >= range.startMs && ms <= range.endMs;

    const paidWashes = bookings.filter((b) => {
      if (!isConfirmedWashBooking(b)) return false;
      const d = getBookingRevenueDate(b);
      return d !== null && inRange(d.getTime());
    });
    const washRevenue = paidWashes.reduce((sum, b) => sum + b.total_price, 0);

    const paidCafeOrders = cafeOrders.filter((o) => {
      if (o.status !== 'delivered') return false;
      const d = getCafeOrderDate(o);
      return d !== null && inRange(d.getTime());
    });
    const cafeRevenue = paidCafeOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    const cafeBySource = {
      app: { orders: 0, revenue: 0 },
      pos: { orders: 0, revenue: 0 },
    };
    for (const o of paidCafeOrders) {
      const bucket = o.orderSource === 'app' ? cafeBySource.app : cafeBySource.pos;
      bucket.orders += 1;
      bucket.revenue += o.totalAmount;
    }

    const combinedRevenue = washRevenue + cafeRevenue;
    const totalTxCount = paidWashes.length + paidCafeOrders.length;
    const avgTicketEgp =
      totalTxCount > 0 ? Math.round((combinedRevenue / totalTxCount) * 10) / 10 : 0;

    const bySource = {
      online_booking: { cars: 0, revenue: 0 },
      walk_in: { cars: 0, revenue: 0 },
      service_center: { cars: 0, revenue: 0 },
    };

    for (const b of bookings) {
      if (b.status === 'cancelled') continue;
      if (!inRange(getBookingActivityMs(b))) continue;
      const src: BookingSource = b.source ?? (b.user_id ? 'online_booking' : 'walk_in');
      bySource[src].cars += 1;
    }
    for (const b of paidWashes) {
      const src: BookingSource = b.source ?? (b.user_id ? 'online_booking' : 'walk_in');
      bySource[src].revenue += b.total_price;
    }

    const rated = bookings.filter(
      (b) => b.ratingSubmitted && typeof b.rating === 'number' && b.rating >= 1
    );
    const avgRating =
      rated.length > 0
        ? Math.round(
            (rated.reduce((sum, b) => sum + (b.rating as number), 0) / rated.length) * 10
          ) / 10
        : null;

    return {
      paidWashes,
      paidCafeOrders,
      washRevenue,
      cafeRevenue,
      combinedRevenue,
      totalTxCount,
      avgTicketEgp,
      cafeBySource,
      bySource,
      avgRating,
      ratingsCount: rated.length,
    };
  }, [bookings, cafeOrders, range.startMs, range.endMs]);

  const payrollRangeDeductions = useMemo(() => {
    let total = 0;
    for (const rec of payrollRecords) {
      for (const entry of rec.entries ?? []) {
        if (entry.date >= range.startDate && entry.date <= range.endDate) {
          total += entry.amount;
        }
      }
    }
    return total;
  }, [payrollRecords, range.startDate, range.endDate]);

  const transactions = useMemo(() => {
    if (!perms.viewTransactionLog) return [];

    const washRows = stats.paidWashes.map((b) => {
      const d = getBookingRevenueDate(b) ?? new Date(range.startMs);
      const src: BookingSource = b.source ?? (b.user_id ? 'online_booking' : 'walk_in');
      const srcMeta = SOURCE_LABELS[src];
      const payMeta = formatPaymentMethod(b.paymentMethod, null);
      return {
        id: `wash-${b.id}`,
        timestampMs: d.getTime(),
        dateTimeLabel: formatDateTimeCairo(d),
        department: 'car_wash' as const,
        departmentAr: 'مغسلة',
        subTagAr: srcMeta.ar,
        customerName: b.customer_name || 'عميل مباشر',
        assignedStaffName: b.assignedStaffName?.trim() || '—',
        paymentMethodAr: payMeta.ar,
        paymentMethodEn: payMeta.en,
        amount: b.total_price,
      };
    });

    const cafeRows = stats.paidCafeOrders.map((o) => {
      const d = getCafeOrderDate(o) ?? new Date(range.startMs);
      const payMeta = formatPaymentMethod(o.paymentMethod, o.paymentOption);
      return {
        id: `cafe-${o.id}`,
        timestampMs: d.getTime(),
        dateTimeLabel: formatDateTimeCairo(d),
        department: 'cafe' as const,
        departmentAr: 'كافيه',
        subTagAr: o.orderSource === 'app' ? 'تطبيق' : 'كاشير',
        customerName: o.customerName || 'عميل كاشير',
        assignedStaffName: o.assignedStaffName?.trim() || '—',
        paymentMethodAr: payMeta.ar,
        paymentMethodEn: payMeta.en,
        amount: o.totalAmount,
      };
    });

    const merged = [...washRows, ...cafeRows].sort((a, b) => b.timestampMs - a.timestampMs);
    if (departmentFilter === 'all') return merged;
    return merged.filter((t) => t.department === departmentFilter);
  }, [perms.viewTransactionLog, stats.paidWashes, stats.paidCafeOrders, departmentFilter, range.startMs]);

  const filteredTxTotal = useMemo(
    () => transactions.reduce((sum, t) => sum + t.amount, 0),
    [transactions]
  );

  const hasAnyPermission =
    perms.viewTotalSummary ||
    perms.viewWashReports ||
    perms.viewCafeReports ||
    perms.viewTransactionLog ||
    perms.viewPayrollSummary ||
    perms.viewInventoryValue;

  const showDateFilter =
    perms.viewTotalSummary ||
    perms.viewWashReports ||
    perms.viewCafeReports ||
    perms.viewTransactionLog ||
    perms.viewPayrollSummary;

  const reportsLoading = (needBookings && bookingsLoading) || (needCafe && cafeLoading);

  return (
    <div className="app-viewport bg-[#0B0E14] text-white flex flex-col overflow-hidden">
      {/* Read-Only Partner Header (No export controls, no operational tabs) */}
      <header className="shrink-0 z-30 bg-[#0B0E14] border-b border-[#263042] pt-[env(safe-area-inset-top)]">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="Carz"
              className="h-[38px] w-auto object-contain select-none shrink-0"
            />
            <div className="h-6 w-px bg-[#263042] shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[15px] sm:text-[16px] font-extrabold text-white leading-tight truncate">
                  لوحة الشريك • <span dir="ltr">Partner</span>
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#38BDF8]/15 border border-[#38BDF8]/40 px-2 py-0.5 text-[10px] font-extrabold text-[#38BDF8]">
                  <Eye className="w-3 h-3" />
                  للاطلاع فقط • Read-Only
                </span>
              </div>
              <p className="text-[11px] font-semibold text-[#94A3B8] truncate mt-0.5">
                {profile?.full_name || 'شريك كارز'}
              </p>
            </div>
          </div>

          <button
            id="sub-owner-logout-btn"
            type="button"
            onClick={() => void signOut()}
            className="rounded-xl bg-[#141923] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 px-3 py-1.5 flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="text-[12px] font-bold text-white">خروج</span>
          </button>
        </div>
      </header>

      {/* Scrollable Content */}
      <main className="flex-1 min-h-0 app-scroll">
        <div className="max-w-5xl w-full mx-auto px-4 pt-5 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col gap-5">
          {!hasAnyPermission ? (
            <section className="carz-card rounded-2xl p-10 text-center flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-[#0B0E14] border border-[#263042] flex items-center justify-center">
                <Lock className="w-7 h-7 text-[#94A3B8]" />
              </div>
              <BilingualLabel
                ar="لم يتم تفعيل أي تقارير لهذا الحساب حالياً"
                en="No reports are currently enabled for your account"
                size="md"
                align="center"
              />
              <p className="text-[12.5px] text-[#94A3B8] max-w-[300px]">
                تواصل مع المالك الرئيسي لتفعيل التقارير المصرح لك بالاطلاع عليها
              </p>
            </section>
          ) : (
            <>
              {/* Reusable 5-Mode Date Filter (zero exports for Sub-Owner) */}
              {showDateFilter && (
                <ReportDateFilter
                  mode={mode}
                  onModeChange={setMode}
                  customStart={customStart}
                  customEnd={customEnd}
                  onCustomRangeApply={(start, end) => {
                    setCustomStart(start);
                    setCustomEnd(end);
                  }}
                  range={range}
                  idPrefix="sub-owner-report"
                />
              )}

              {/* Financial KPI Cards (Filtered strictly by permissions) */}
              {(perms.viewTotalSummary || perms.viewWashReports || perms.viewCafeReports) &&
                (reportsLoading ? (
                  <div className="carz-card rounded-2xl p-8 flex justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
                  </div>
                ) : (
                  <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {perms.viewTotalSummary && (
                      <div className="rounded-2xl p-4 bg-[#10221D] border border-[#10B981]/50 flex items-center justify-between gap-3">
                        <div className="flex flex-col gap-1">
                          <BilingualLabel
                            ar="إجمالي الإيرادات"
                            en="Total Combined Revenue"
                            size="sm"
                            arClassName="text-[#10B981]"
                          />
                          <span className="ltr-num text-[26px] font-black text-white leading-tight mt-0.5">
                            {stats.combinedRevenue.toLocaleString('en-US')}{' '}
                            <span className="text-[13px] font-bold text-[#10B981]">EGP</span>
                          </span>
                          <span className="text-[11px] font-semibold text-[#94A3B8]">
                            <span className="ltr-num font-bold text-white">
                              {stats.totalTxCount}
                            </span>{' '}
                            عملية • متوسط{' '}
                            <span className="ltr-num font-bold text-[#10B981]">
                              {stats.avgTicketEgp.toLocaleString('en-US')} EGP
                            </span>
                          </span>
                        </div>
                        <div className="w-11 h-11 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 text-[#10B981] flex items-center justify-center shrink-0">
                          <Banknote className="w-5 h-5" />
                        </div>
                      </div>
                    )}

                    {perms.viewWashReports && (
                      <div className="rounded-2xl p-4 bg-[#131C2B] border border-[#38BDF8]/45 flex items-center justify-between gap-3">
                        <div className="flex flex-col gap-1">
                          <BilingualLabel
                            ar="إيرادات المغسلة"
                            en="Car Wash Revenue"
                            size="sm"
                            arClassName="text-[#38BDF8]"
                          />
                          <span className="ltr-num text-[26px] font-black text-white leading-tight mt-0.5">
                            {stats.washRevenue.toLocaleString('en-US')}{' '}
                            <span className="text-[13px] font-bold text-[#38BDF8]">EGP</span>
                          </span>
                          <span className="text-[11px] font-semibold text-[#94A3B8]">
                            <span className="ltr-num font-bold text-white">
                              {stats.paidWashes.length}
                            </span>{' '}
                            سيارة مكتملة
                          </span>
                        </div>
                        <div className="w-11 h-11 rounded-xl bg-[#38BDF8]/20 border border-[#38BDF8]/40 text-[#38BDF8] flex items-center justify-center shrink-0">
                          <Car className="w-5 h-5" />
                        </div>
                      </div>
                    )}

                    {perms.viewCafeReports && (
                      <div className="rounded-2xl p-4 bg-[#1F1710] border border-amber-500/45 flex items-center justify-between gap-3">
                        <div className="flex flex-col gap-1">
                          <BilingualLabel
                            ar="إيرادات الكافيه"
                            en="Cafe Revenue"
                            size="sm"
                            arClassName="text-amber-300"
                          />
                          <span className="ltr-num text-[26px] font-black text-white leading-tight mt-0.5">
                            {stats.cafeRevenue.toLocaleString('en-US')}{' '}
                            <span className="text-[13px] font-bold text-amber-300">EGP</span>
                          </span>
                          <span className="text-[11px] font-semibold text-[#94A3B8]">
                            <span className="ltr-num font-bold text-amber-200">
                              {stats.paidCafeOrders.length}
                            </span>{' '}
                            طلب (تطبيق {stats.cafeBySource.app.orders} • كاشير{' '}
                            {stats.cafeBySource.pos.orders})
                          </span>
                        </div>
                        <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
                          <Coffee className="w-5 h-5" />
                        </div>
                      </div>
                    )}
                  </section>
                ))}

              {/* Car Wash Source Breakdown & Rating (viewWashReports) */}
              {perms.viewWashReports && !reportsLoading && (
                <section className="carz-card rounded-2xl p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <BilingualLabel
                      ar="توزيع سيارات المغسلة حسب المصدر"
                      en="Wash Breakdown by Source"
                      size="sm"
                    />
                    {stats.avgRating !== null && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 border border-amber-400/40 px-2.5 py-1 text-[11.5px] font-extrabold text-amber-300">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span className="ltr-num">{stats.avgRating.toFixed(1)}</span> (
                        <span className="ltr-num">{stats.ratingsCount}</span>)
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    {(['online_booking', 'walk_in', 'service_center'] as const).map((src) => {
                      const meta = SOURCE_LABELS[src];
                      const Icon = meta.icon;
                      const bucket = stats.bySource[src];
                      return (
                        <div
                          key={src}
                          className="rounded-xl bg-[#0B0E14] border border-[#263042] p-3 flex flex-col gap-1"
                        >
                          <span
                            className={`self-start inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                          >
                            <Icon className="w-3 h-3" />
                            {meta.ar}
                          </span>
                          <span className="ltr-num text-[18px] font-black text-white mt-0.5">
                            {bucket.cars}{' '}
                            <span className="text-[11px] font-semibold text-[#94A3B8]">
                              cars
                            </span>
                          </span>
                          <span className="ltr-num text-[12px] font-extrabold text-[#10B981]">
                            {bucket.revenue.toLocaleString('en-US')} EGP
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Cafe Revenue Breakdown (viewCafeReports) */}
              {perms.viewCafeReports && !reportsLoading && (
                <section className="carz-card rounded-2xl p-4 flex flex-col gap-3">
                  <BilingualLabel
                    ar="توزيع مبيعات الكافيه"
                    en="Cafe Revenue Breakdown (App / POS)"
                    size="sm"
                    arClassName="text-amber-300"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-[#0B0E14] border border-[#263042] p-3 flex flex-col gap-1">
                      <span className="self-start inline-flex items-center gap-1 rounded-md border bg-[#38BDF8]/12 border-[#38BDF8]/35 text-[#38BDF8] px-2 py-0.5 text-[10px] font-bold">
                        <Smartphone className="w-3 h-3" />
                        تطبيق • App
                      </span>
                      <span className="ltr-num text-[18px] font-black text-white mt-0.5">
                        {stats.cafeBySource.app.orders}{' '}
                        <span className="text-[11px] font-semibold text-[#94A3B8]">
                          orders
                        </span>
                      </span>
                      <span className="ltr-num text-[12px] font-extrabold text-amber-300">
                        {stats.cafeBySource.app.revenue.toLocaleString('en-US')} EGP
                      </span>
                    </div>

                    <div className="rounded-xl bg-[#0B0E14] border border-[#263042] p-3 flex flex-col gap-1">
                      <span className="self-start inline-flex items-center gap-1 rounded-md border bg-amber-500/15 border-amber-500/40 text-amber-300 px-2 py-0.5 text-[10px] font-bold">
                        <Store className="w-3 h-3" />
                        كاشير • POS
                      </span>
                      <span className="ltr-num text-[18px] font-black text-white mt-0.5">
                        {stats.cafeBySource.pos.orders}{' '}
                        <span className="text-[11px] font-semibold text-[#94A3B8]">
                          orders
                        </span>
                      </span>
                      <span className="ltr-num text-[12px] font-extrabold text-amber-300">
                        {stats.cafeBySource.pos.revenue.toLocaleString('en-US')} EGP
                      </span>
                    </div>
                  </div>
                </section>
              )}

              {/* Read-Only Unified Transaction Audit Log (NO Export buttons) */}
              {perms.viewTransactionLog && (
                <section className="carz-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2">
                      <ReceiptText className="w-5 h-5 text-[#38BDF8]" />
                      <BilingualLabel
                        ar="سجل العمليات التفصيلي"
                        en="Transaction Audit Log (View Only)"
                        size="md"
                      />
                    </div>

                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          { id: 'all', ar: 'الكل' },
                          { id: 'car_wash', ar: 'المغسلة فقط' },
                          { id: 'cafe', ar: 'الكافيه فقط' },
                        ] as const
                      ).map((pill) => (
                        <button
                          key={pill.id}
                          type="button"
                          onClick={() => setDepartmentFilter(pill.id)}
                          className={`rounded-xl px-3 py-1.5 text-[12px] font-bold border transition-colors cursor-pointer ${
                            departmentFilter === pill.id
                              ? 'bg-[#DC2626] border-[#DC2626] text-white'
                              : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8] hover:text-white'
                          }`}
                        >
                          {pill.ar}
                        </button>
                      ))}
                    </div>
                  </div>

                  {transactions.length === 0 ? (
                    <div className="rounded-xl bg-[#0B0E14] border border-[#263042] p-6 text-center text-[13px] text-[#94A3B8]">
                      لا توجد عمليات مكتملة في هذه الفترة
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-[#263042]">
                      <table className="w-full text-start border-collapse min-w-[640px]">
                        <thead>
                          <tr className="bg-[#0B0E14] border-b border-[#263042] text-[11.5px] font-extrabold text-[#94A3B8]">
                            <th className="py-3 px-3 text-start">التاريخ والوقت</th>
                            <th className="py-3 px-3 text-start">القسم</th>
                            <th className="py-3 px-3 text-start">العميل</th>
                            <th className="py-3 px-3 text-start">الموظف المسؤول</th>
                            <th className="py-3 px-3 text-start">الدفع</th>
                            <th className="py-3 px-3 text-end">المبلغ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#263042]/70 text-[12.5px]">
                          {transactions.map((tx) => (
                            <tr key={tx.id}>
                              <td className="py-3 px-3 whitespace-nowrap ltr-num font-bold text-[#E2E8F0]">
                                {tx.dateTimeLabel}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <span
                                  className={`rounded-md border px-2 py-0.5 text-[11px] font-extrabold ${
                                    tx.department === 'car_wash'
                                      ? 'bg-[#38BDF8]/15 border-[#38BDF8]/40 text-[#38BDF8]'
                                      : 'bg-amber-500/15 border-amber-400/45 text-amber-300'
                                  }`}
                                >
                                  {tx.departmentAr} ({tx.subTagAr})
                                </span>
                              </td>
                              <td className="py-3 px-3 font-bold text-white">
                                {tx.customerName}
                              </td>
                              <td className="py-3 px-3 font-semibold text-[#CBD5E1]">
                                {tx.assignedStaffName}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap text-[#CBD5E1]">
                                {tx.paymentMethodAr} • {tx.paymentMethodEn}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap text-end ltr-num font-black text-[#10B981]">
                                {tx.amount.toLocaleString('en-US')} EGP
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-[#0B0E14] border-t-2 border-[#263042] font-black text-white">
                            <td colSpan={5} className="py-3 px-3 text-[13px]">
                              الإجمالي ({transactions.length} عملية)
                            </td>
                            <td className="py-3 px-3 text-end ltr-num text-[15px] text-[#10B981]">
                              {filteredTxTotal.toLocaleString('en-US')} EGP
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {/* Read-Only Payroll Summary (viewPayrollSummary) */}
              {perms.viewPayrollSummary && (
                <section className="carz-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Users className="w-5 h-5 text-[#10B981]" />
                      <BilingualLabel
                        ar="ملخص الرواتب والسلف (للاطلاع فقط)"
                        en="Payroll Summary (Read-Only)"
                        size="md"
                      />
                    </div>
                    <span className="rounded-lg bg-amber-500/15 border border-amber-400/35 px-2.5 py-1 text-[11px] font-bold text-amber-300">
                      سلف/خصومات الفترة:{' '}
                      <span className="ltr-num font-black">
                        {payrollRangeDeductions.toLocaleString('en-US')} EGP
                      </span>
                    </span>
                  </div>

                  {payrollLoading ? (
                    <div className="py-6 flex justify-center">
                      <Loader2 className="w-5 h-5 animate-spin text-[#38BDF8]" />
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="rounded-xl bg-[#0B0E14] border border-[#263042] p-3">
                          <span className="ltr-num text-[18px] font-black text-white block">
                            {payrollSummary.totalBase.toLocaleString('en-US')}
                          </span>
                          <BilingualLabel ar="إجمالي الرواتب" en="Base (EGP)" size="xs" />
                        </div>
                        <div className="rounded-xl bg-[#0B0E14] border border-amber-500/35 p-3">
                          <span className="ltr-num text-[18px] font-black text-amber-400 block">
                            -{payrollSummary.totalDeductions.toLocaleString('en-US')}
                          </span>
                          <BilingualLabel ar="السلف والخصم" en="Deducted" size="xs" />
                        </div>
                        <div className="rounded-xl bg-[#10221D] border border-[#10B981]/45 p-3">
                          <span className="ltr-num text-[18px] font-black text-[#10B981] block">
                            {payrollSummary.totalNetRemaining.toLocaleString('en-US')}
                          </span>
                          <BilingualLabel ar="المتبقي للصرف" en="Net Due" size="xs" />
                        </div>
                      </div>

                      {payrollRecords.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {payrollRecords.map((rec) => {
                            const { totalDeductions, netRemaining } = getPayrollTotals(rec);
                            const roleMeta =
                              STAFF_SUBROLE_META[rec.staffSubRole ?? 'washing_staff'];
                            return (
                              <div
                                key={rec.id}
                                className="rounded-xl bg-[#0B0E14] border border-[#263042] p-3 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[13.5px] font-extrabold text-white truncate">
                                      {rec.name}
                                    </span>
                                    <span
                                      className={`rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold ${roleMeta.badgeClass}`}
                                    >
                                      {roleMeta.ar}
                                    </span>
                                  </div>
                                  <span className="ltr-num text-[11px] text-[#94A3B8]">
                                    أساسي {rec.baseSalary} • سلف/خصم -{totalDeductions}
                                  </span>
                                </div>
                                <span
                                  className={`ltr-num text-[14px] font-black shrink-0 ${
                                    netRemaining < 0 ? 'text-red-400' : 'text-[#10B981]'
                                  }`}
                                >
                                  {netRemaining.toLocaleString('en-US')} EGP
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </section>
              )}

              {/* Read-Only Inventory Value Summary (viewInventoryValue) */}
              {perms.viewInventoryValue && (
                <section className="carz-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Package className="w-5 h-5 text-[#38BDF8]" />
                      <BilingualLabel
                        ar="إجمالي قيمة المخزون (للاطلاع فقط)"
                        en="Inventory Value Summary (Read-Only)"
                        size="md"
                      />
                    </div>
                    {lowStockCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626]/15 border border-[#DC2626]/45 px-2.5 py-1 text-[11px] font-extrabold text-red-300">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#DC2626]" />
                        <span className="ltr-num">{lowStockCount}</span> منخفض
                      </span>
                    )}
                  </div>

                  {inventoryLoading ? (
                    <div className="py-6 flex justify-center">
                      <Loader2 className="w-5 h-5 animate-spin text-[#38BDF8]" />
                    </div>
                  ) : (
                    <>
                      <div className="rounded-xl bg-[#10221D] border border-[#10B981]/45 p-4 flex items-center justify-between">
                        <BilingualLabel
                          ar="إجمالي قيمة المخزون"
                          en="Total Inventory Value"
                          size="sm"
                          arClassName="text-[#10B981]"
                        />
                        <span className="ltr-num text-[24px] font-black text-white">
                          {Math.round(totalInventoryValue).toLocaleString('en-US')}{' '}
                          <span className="text-[13px] text-[#10B981]">EGP</span>
                        </span>
                      </div>

                      {inventoryItems.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {inventoryItems.map((item) => {
                            const val = Math.round(item.quantity * item.price * 100) / 100;
                            return (
                              <div
                                key={item.id}
                                className="rounded-xl bg-[#0B0E14] border border-[#263042] p-3 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <span className="text-[13.5px] font-extrabold text-white block truncate">
                                    {item.name}
                                  </span>
                                  <span className="ltr-num text-[11px] text-[#94A3B8]">
                                    {item.quantity} {item.unit} × {item.price} EGP
                                  </span>
                                </div>
                                <span className="ltr-num text-[14px] font-black text-[#10B981] shrink-0">
                                  {val.toLocaleString('en-US')} EGP
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
