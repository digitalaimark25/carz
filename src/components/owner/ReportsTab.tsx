import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Banknote,
  Car,
  CheckCircle2,
  Coffee,
  FileSpreadsheet,
  FileText,
  Footprints,
  Gift,
  Loader2,
  MessageSquare,
  Pencil,
  ReceiptText,
  Smartphone,
  Star,
  Store,
  Trash2,
  Wrench,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import {
  DeleteTransactionModal,
  EditTransactionModal,
  type EditableTransaction,
} from './TransactionActionModals';
import { ReportDateFilter } from '../shared/ReportDateFilter';
import { useAuth } from '../../context/useAuth';
import {
  resolveReportDateRange,
  type ReportRangeMode,
} from '../../lib/reportDateRange';
import {
  formatDateTimeCairo,
  getCairoDateKey,
  getCairoDayBoundaryMs,
} from '../../lib/storeInfo';
import type {
  Booking,
  BookingSource,
  CafeAppPaymentOption,
  CafeOrder,
  CafeOrderSource,
  PaymentMethod,
} from '../../types';

type DepartmentFilter = 'all' | 'car_wash' | 'cafe';

interface ReportsTabProps {
  bookings: Booking[];
  cafeOrders?: CafeOrder[];
  loading: boolean;
  staffNameSuggestions?: string[];
}

interface UnifiedTransaction {
  id: string;
  docId: string;
  timestampMs: number;
  dateTimeLabel: string;
  department: 'car_wash' | 'cafe';
  departmentAr: string;
  departmentEn: string;
  source: BookingSource | CafeOrderSource;
  subTagAr: string;
  subTagEn: string;
  customerName: string;
  assignedStaffName: string;
  paymentMethod: PaymentMethod | null;
  paymentOption: CafeAppPaymentOption | null;
  paymentMethodAr: string;
  paymentMethodEn: string;
  amount: number;
}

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
  if (ts && typeof ts.toDate === 'function') {
    return ts.toDate();
  }
  if (booking.slot_date) {
    return new Date(getCairoDayBoundaryMs(booking.slot_date, false) + 12 * 3600_000);
  }
  return null;
}

function getBookingActivityMs(booking: Booking): number | null {
  const ts = booking.created_at ?? booking.paymentConfirmedAt ?? booking.updated_at;
  if (ts && typeof ts.toDate === 'function') {
    return ts.toDate().getTime();
  }
  if (booking.slot_date) {
    return getCairoDayBoundaryMs(booking.slot_date, false) + 12 * 3600_000;
  }
  return null;
}

function getCafeOrderDate(order: CafeOrder): Date | null {
  const ts = order.createdAt ?? order.updatedAt;
  if (ts && typeof ts.toDate === 'function') {
    return ts.toDate();
  }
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

export function ReportsTab({
  bookings,
  cafeOrders = [],
  loading,
  staffNameSuggestions = [],
}: ReportsTabProps) {
  const { profile } = useAuth();
  const isOwner = profile?.role === 'owner';

  const [todayKey] = useState(() => getCairoDateKey(new Date()));
  const [mode, setMode] = useState<ReportRangeMode>('today');
  const [customStart, setCustomStart] = useState<string>(todayKey);
  const [customEnd, setCustomEnd] = useState<string>(todayKey);
  const [departmentFilter, setDepartmentFilter] = useState<DepartmentFilter>('all');
  const [editingTx, setEditingTx] = useState<EditableTransaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<EditableTransaction | null>(null);
  const [toastMsg, setToastMsg] = useState<{ ar: string; en: string } | null>(null);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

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

    let freeWashes = 0;
    for (const b of bookings) {
      if (b.status === 'cancelled') continue;
      if (!inRange(getBookingActivityMs(b))) continue;
      const src: BookingSource = b.source ?? (b.user_id ? 'online_booking' : 'walk_in');
      bySource[src].cars += 1;
      if (b.used_free_wash) freeWashes += 1;
    }
    for (const b of paidWashes) {
      const src: BookingSource = b.source ?? (b.user_id ? 'online_booking' : 'walk_in');
      bySource[src].revenue += b.total_price;
    }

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
      freeWashes,
    };
  }, [bookings, cafeOrders, range.startMs, range.endMs]);

  // Unified chronological transaction audit log (Africa/Cairo timestamps)
  const allTransactions = useMemo<UnifiedTransaction[]>(() => {
    const washRows: UnifiedTransaction[] = stats.paidWashes.map((b) => {
      const d = getBookingRevenueDate(b) ?? new Date(range.startMs);
      const src: BookingSource = b.source ?? (b.user_id ? 'online_booking' : 'walk_in');
      const srcMeta = SOURCE_LABELS[src];
      const payMeta = formatPaymentMethod(b.paymentMethod, null);

      return {
        id: `wash-${b.id}`,
        docId: b.id,
        timestampMs: d.getTime(),
        dateTimeLabel: formatDateTimeCairo(d),
        department: 'car_wash',
        departmentAr: 'مغسلة',
        departmentEn: 'Car Wash',
        source: src,
        subTagAr: srcMeta.ar,
        subTagEn: srcMeta.en,
        customerName: b.customer_name || 'عميل مباشر',
        assignedStaffName: b.assignedStaffName?.trim() || '—',
        paymentMethod: b.paymentMethod ?? null,
        paymentOption: null,
        paymentMethodAr: payMeta.ar,
        paymentMethodEn: payMeta.en,
        amount: b.total_price,
      };
    });

    const cafeRows: UnifiedTransaction[] = stats.paidCafeOrders.map((o) => {
      const d = getCafeOrderDate(o) ?? new Date(range.startMs);
      const payMeta = formatPaymentMethod(o.paymentMethod, o.paymentOption);

      return {
        id: `cafe-${o.id}`,
        docId: o.id,
        timestampMs: d.getTime(),
        dateTimeLabel: formatDateTimeCairo(d),
        department: 'cafe',
        departmentAr: 'كافيه',
        departmentEn: 'Cafe',
        source: o.orderSource,
        subTagAr: o.orderSource === 'app' ? 'تطبيق' : 'كاشير',
        subTagEn: o.orderSource === 'app' ? 'App' : 'POS',
        customerName: o.customerName || 'عميل كاشير',
        assignedStaffName: o.assignedStaffName?.trim() || '—',
        paymentMethod: o.paymentMethod ?? null,
        paymentOption: o.paymentOption ?? null,
        paymentMethodAr: payMeta.ar,
        paymentMethodEn: payMeta.en,
        amount: o.totalAmount,
      };
    });

    return [...washRows, ...cafeRows].sort((a, b) => b.timestampMs - a.timestampMs);
  }, [stats.paidWashes, stats.paidCafeOrders, range.startMs]);

  const filteredTransactions = useMemo(() => {
    if (departmentFilter === 'all') return allTransactions;
    return allTransactions.filter((t) => t.department === departmentFilter);
  }, [allTransactions, departmentFilter]);

  const filteredTotalAmount = useMemo(
    () => filteredTransactions.reduce((sum, t) => sum + t.amount, 0),
    [filteredTransactions]
  );

  // Overall Customer Reviews & Average Rating across all rated bookings
  const reviewsSummary = useMemo(() => {
    const rated = bookings
      .filter((b) => b.ratingSubmitted && typeof b.rating === 'number' && b.rating >= 1)
      .map((b) => {
        const ts = b.ratedAt ?? b.updated_at ?? b.created_at;
        const dateObj =
          ts && typeof ts.toDate === 'function' ? ts.toDate() : new Date(range.startMs);
        return {
          id: b.id,
          rating: b.rating as number,
          comment: b.reviewComment?.trim() || '',
          customerName: b.customer_name || 'عميل كارز',
          carInfo: b.car_info || '',
          assignedStaffName: b.assignedStaffName?.trim() || '—',
          dateTimeLabel: formatDateTimeCairo(dateObj),
          timestampMs: dateObj.getTime(),
        };
      })
      .sort((a, b) => b.timestampMs - a.timestampMs);

    const avg =
      rated.length > 0
        ? Math.round((rated.reduce((sum, r) => sum + r.rating, 0) / rated.length) * 10) / 10
        : null;

    return {
      reviews: rated,
      count: rated.length,
      average: avg,
    };
  }, [bookings, range.startMs]);

  // One-Click Excel (.xlsx) Export strictly for the selected range
  const handleExportExcel = async () => {
    const XLSX = await import('xlsx');
    const sheetRows: Array<Array<string | number>> = [
      ['Carz Car Wash & Cafe — Financial Report / التقرير المالي'],
      ['Report Range / الفترة', range.headerLabel],
      ['Timezone / التوقيت', 'Africa/Cairo (00:00:00 – 23:59:59)'],
      ['Total Combined Revenue (EGP) / إجمالي الإيرادات', stats.combinedRevenue],
      ['Car Wash Revenue (EGP) / إيرادات المغسلة', stats.washRevenue],
      ['Cafe Revenue (EGP) / إيرادات الكافيه', stats.cafeRevenue],
      ['Total Transactions / عدد العمليات', stats.totalTxCount],
      ['Average Ticket Size (EGP) / متوسط قيمة العملية', stats.avgTicketEgp],
      [],
      [
        'Date & Time / التاريخ والوقت',
        'Department / القسم',
        'Source / المصدر',
        'Customer Name / اسم العميل',
        'Assigned Staff / الموظف المسؤول',
        'Payment Method / طريقة الدفع',
        'Amount (EGP) / المبلغ',
      ],
      ...filteredTransactions.map((t) => [
        t.dateTimeLabel,
        `${t.departmentAr} / ${t.departmentEn}`,
        `${t.subTagAr} / ${t.subTagEn}`,
        t.customerName,
        t.assignedStaffName,
        `${t.paymentMethodAr} / ${t.paymentMethodEn}`,
        t.amount,
      ]),
      [],
      ['TOTAL / الإجمالي', '', '', '', '', `${filteredTransactions.length} tx`, filteredTotalAmount],
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(sheetRows);
    worksheet['!cols'] = [
      { wch: 24 },
      { wch: 18 },
      { wch: 18 },
      { wch: 22 },
      { wch: 20 },
      { wch: 20 },
      { wch: 14 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Carz Report');
    XLSX.writeFile(workbook, `Carz_Report_${range.fileDateTag}.xlsx`);
  };

  // One-Click PDF Print Export (temporarily sets document.title for dynamic PDF filename)
  const handleExportPdf = () => {
    const prevTitle = document.title;
    document.title = `Carz_Report_${range.fileDateTag}`;
    const restore = () => {
      document.title = prevTitle;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.print();
    window.setTimeout(restore, 1500);
  };

  return (
    <div className="flex flex-col gap-5 carz-report-printable">
      {/* Print-Only Branded Header (Hidden on screen, crisp white-paper header in PDF) */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-black pb-3 mb-2">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="Carz" className="h-12 w-auto object-contain" />
          <div>
            <h1 className="text-[20px] font-black text-black">
              كارز لغسيل السيارات والكافيه • Carz Financial Report
            </h1>
            <p className="text-[12px] text-gray-700 font-semibold">{range.headerLabel}</p>
            <p className="text-[10px] text-gray-600">
              File: Carz_Report_{range.fileDateTag}.pdf • Africa/Cairo
            </p>
          </div>
        </div>
        <div className="text-end text-[11px] text-gray-700">
          <p>34 El Hegaz St, Heliopolis, Cairo</p>
          <p className="ltr-num">010 40015114</p>
        </div>
      </div>

      {/* Screen Header + Export Buttons */}
      <div className="flex flex-col gap-3 print:hidden">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <BilingualLabel
            ar="التقارير المالية وسجل العمليات"
            en="Financial Reports & Transaction Log"
            size="lg"
          />

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              id="report-export-excel-btn"
              type="button"
              onClick={handleExportExcel}
              className="flex-1 sm:flex-initial rounded-xl bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/50 text-[#10B981] px-3.5 py-2.5 text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span>تصدير Excel</span>
            </button>

            <button
              id="report-export-pdf-btn"
              type="button"
              onClick={handleExportPdf}
              className="flex-1 sm:flex-initial rounded-xl bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 border border-[#38BDF8]/50 text-[#38BDF8] px-3.5 py-2.5 text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>تصدير PDF</span>
            </button>
          </div>
        </div>

        {/* Reusable 5-Mode Date Filter (Today / Yesterday / Week / Month / Custom Range) */}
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
          idPrefix="report"
        />
      </div>

      {loading ? (
        <div className="carz-card rounded-2xl p-10 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
        </div>
      ) : (
        <>
          {/* Financial Summary Header: Combined Total, Car Wash, Cafe */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 print:grid-cols-3">
            {/* Total Combined Revenue + Tx Count & Average Ticket */}
            <div className="rounded-2xl p-4 bg-[#10221D] border border-[#10B981]/50 flex items-center justify-between gap-3 print:bg-white print:border-black">
              <div className="flex flex-col gap-1">
                <BilingualLabel
                  ar="إجمالي الإيرادات"
                  en="Total Combined Revenue"
                  size="sm"
                  arClassName="text-[#10B981] print:text-black"
                  enClassName="print:text-gray-700"
                />
                <span className="ltr-num text-[26px] font-black text-white print:text-black leading-tight mt-0.5">
                  {stats.combinedRevenue.toLocaleString('en-US')}{' '}
                  <span className="text-[13px] font-bold text-[#10B981] print:text-black">
                    EGP
                  </span>
                </span>
                <span className="text-[11px] font-semibold text-[#94A3B8] print:text-gray-700">
                  <span className="ltr-num font-bold text-white print:text-black">
                    {stats.totalTxCount}
                  </span>{' '}
                  عملية • متوسط{' '}
                  <span className="ltr-num font-bold text-[#10B981] print:text-black">
                    {stats.avgTicketEgp.toLocaleString('en-US')} EGP
                  </span>
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 text-[#10B981] flex items-center justify-center shrink-0 print:hidden">
                <Banknote className="w-5 h-5" />
              </div>
            </div>

            {/* Car Wash Revenue */}
            <div className="rounded-2xl p-4 bg-[#131C2B] border border-[#38BDF8]/45 flex items-center justify-between gap-3 print:bg-white print:border-black">
              <div className="flex flex-col gap-1">
                <BilingualLabel
                  ar="إيرادات المغسلة"
                  en="Car Wash Revenue"
                  size="sm"
                  arClassName="text-[#38BDF8] print:text-black"
                  enClassName="print:text-gray-700"
                />
                <span className="ltr-num text-[26px] font-black text-white print:text-black leading-tight mt-0.5">
                  {stats.washRevenue.toLocaleString('en-US')}{' '}
                  <span className="text-[13px] font-bold text-[#38BDF8] print:text-black">
                    EGP
                  </span>
                </span>
                <span className="text-[11px] font-semibold text-[#94A3B8] print:text-gray-700">
                  <span className="ltr-num font-bold text-white print:text-black">
                    {stats.paidWashes.length}
                  </span>{' '}
                  سيارة مكتملة
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#38BDF8]/20 border border-[#38BDF8]/40 text-[#38BDF8] flex items-center justify-center shrink-0 print:hidden">
                <Car className="w-5 h-5" />
              </div>
            </div>

            {/* Cafe Revenue */}
            <div className="rounded-2xl p-4 bg-[#1F1710] border border-amber-500/45 flex items-center justify-between gap-3 print:bg-white print:border-black">
              <div className="flex flex-col gap-1">
                <BilingualLabel
                  ar="إيرادات الكافيه"
                  en="Cafe Revenue"
                  size="sm"
                  arClassName="text-amber-300 print:text-black"
                  enClassName="print:text-gray-700"
                />
                <span className="ltr-num text-[26px] font-black text-white print:text-black leading-tight mt-0.5">
                  {stats.cafeRevenue.toLocaleString('en-US')}{' '}
                  <span className="text-[13px] font-bold text-amber-300 print:text-black">
                    EGP
                  </span>
                </span>
                <span className="text-[11px] font-semibold text-[#94A3B8] print:text-gray-700">
                  <span className="ltr-num font-bold text-amber-200 print:text-black">
                    {stats.paidCafeOrders.length}
                  </span>{' '}
                  طلبات كافيه
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0 print:hidden">
                <Coffee className="w-5 h-5" />
              </div>
            </div>
          </section>

          {/* Breakdown Row: Car Wash Sources + Cafe Sources */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 print:hidden">
            {/* Car Wash Source Breakdown (Online / Walk-in / Service Center) */}
            <section className="lg:col-span-3 carz-card rounded-2xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <BilingualLabel
                  ar="توزيع سيارات المغسلة حسب المصدر"
                  en="Wash Breakdown by Source"
                  size="sm"
                />
                {stats.freeWashes > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#38BDF8]/12 border border-[#38BDF8]/35 px-2 py-1 text-[11px] font-bold text-[#38BDF8]">
                    <Gift className="w-3 h-3" />
                    <span className="ltr-num">{stats.freeWashes}</span> مجانية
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
                        <span className="text-[11px] font-semibold text-[#94A3B8]">cars</span>
                      </span>
                      <span className="ltr-num text-[12px] font-extrabold text-[#10B981]">
                        {bucket.revenue.toLocaleString('en-US')} EGP
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Cafe Revenue Breakdown (App / POS) */}
            <section className="lg:col-span-2 carz-card rounded-2xl p-4 flex flex-col gap-3">
              <BilingualLabel
                ar="توزيع مبيعات الكافيه"
                en="Cafe Revenue (App / POS)"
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
                    <span className="text-[11px] font-semibold text-[#94A3B8]">orders</span>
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
                    <span className="text-[11px] font-semibold text-[#94A3B8]">orders</span>
                  </span>
                  <span className="ltr-num text-[12px] font-extrabold text-amber-300">
                    {stats.cafeBySource.pos.revenue.toLocaleString('en-US')} EGP
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* Unified Chronological Transaction Audit Log */}
          <section className="carz-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4 print:bg-white print:border-black print:p-0 print:shadow-none">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <ReceiptText className="w-5 h-5 text-[#38BDF8] print:hidden" />
                <BilingualLabel
                  ar="سجل العمليات التفصيلي"
                  en="Unified Transaction Audit Log"
                  size="md"
                  arClassName="print:text-black"
                  enClassName="print:text-gray-700"
                />
              </div>

              {/* Department Filter Pills */}
              <div className="flex items-center gap-1.5 print:hidden">
                {(
                  [
                    { id: 'all', ar: `الكل (${allTransactions.length})` },
                    { id: 'car_wash', ar: `المغسلة فقط (${stats.paidWashes.length})` },
                    { id: 'cafe', ar: `الكافيه فقط (${stats.paidCafeOrders.length})` },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    id={`report-dept-${pill.id}`}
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

            {filteredTransactions.length === 0 ? (
              <div className="rounded-xl bg-[#0B0E14] border border-[#263042] p-8 text-center print:bg-white print:border-gray-300">
                <BilingualLabel
                  ar="لا توجد عمليات مكتملة في هذه الفترة"
                  en="No Completed Transactions in This Period"
                  size="sm"
                  align="center"
                  arClassName="print:text-black"
                />
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#263042] print:border-black print:overflow-visible">
                <table className="w-full text-start border-collapse min-w-[680px] print:min-w-0">
                  <thead>
                    <tr className="bg-[#0B0E14] border-b border-[#263042] text-[11.5px] font-extrabold text-[#94A3B8] print:bg-gray-100 print:text-black print:border-black">
                      <th className="py-3 px-3 text-start">التاريخ والوقت • Date &amp; Time</th>
                      <th className="py-3 px-3 text-start">القسم • Dept</th>
                      <th className="py-3 px-3 text-start">العميل • Customer</th>
                      <th className="py-3 px-3 text-start">الموظف المسؤول • Staff</th>
                      <th className="py-3 px-3 text-start">الدفع • Payment</th>
                      <th className="py-3 px-3 text-end">المبلغ • EGP</th>
                      {isOwner && (
                        <th className="py-3 px-3 text-center print:hidden">
                          إجراءات • Actions
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#263042]/70 text-[12.5px] print:divide-gray-300">
                    {filteredTransactions.map((tx) => {
                      const editable: EditableTransaction = {
                        rowKey: tx.id,
                        docId: tx.docId,
                        department: tx.department,
                        departmentAr: tx.departmentAr,
                        departmentEn: tx.departmentEn,
                        source: tx.source,
                        customerName: tx.customerName,
                        assignedStaffName: tx.assignedStaffName,
                        paymentMethod: tx.paymentMethod,
                        paymentOption: tx.paymentOption,
                        amount: tx.amount,
                        timestampMs: tx.timestampMs,
                        dateTimeLabel: tx.dateTimeLabel,
                      };

                      return (
                        <tr
                          key={tx.id}
                          className="hover:bg-[#1A2233]/40 transition-colors print:text-black"
                        >
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="ltr-num font-bold text-[#E2E8F0] print:text-black">
                              {tx.dateTimeLabel}
                            </span>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-extrabold print:border-gray-400 print:text-black print:bg-transparent ${
                                  tx.department === 'car_wash'
                                    ? 'bg-[#38BDF8]/15 border-[#38BDF8]/40 text-[#38BDF8]'
                                    : 'bg-amber-500/15 border-amber-400/45 text-amber-300'
                                }`}
                              >
                                {tx.department === 'car_wash' ? (
                                  <Car className="w-3 h-3 print:hidden" />
                                ) : (
                                  <Coffee className="w-3 h-3 print:hidden" />
                                )}
                                {tx.departmentAr}
                              </span>
                              <span className="text-[10.5px] font-semibold text-[#94A3B8] print:text-gray-700">
                                ({tx.subTagAr})
                              </span>
                            </div>
                          </td>

                          <td className="py-3 px-3 font-bold text-white print:text-black">
                            {tx.customerName}
                          </td>

                          <td className="py-3 px-3 font-semibold text-[#CBD5E1] print:text-black">
                            {tx.assignedStaffName}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap text-[#CBD5E1] print:text-black">
                            <span className="font-bold">{tx.paymentMethodAr}</span>
                            <span className="text-[10.5px] text-[#94A3B8] print:text-gray-600">
                              {' '}
                              • {tx.paymentMethodEn}
                            </span>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap text-end">
                            <span className="ltr-num font-black text-[#10B981] print:text-black">
                              {tx.amount.toLocaleString('en-US')} EGP
                            </span>
                          </td>

                          {isOwner && (
                            <td className="py-3 px-3 whitespace-nowrap print:hidden">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  id={`edit-tx-${tx.id}`}
                                  onClick={() => setEditingTx(editable)}
                                  title="تعديل / Edit"
                                  aria-label={`Edit transaction ${tx.customerName}`}
                                  className="w-8 h-8 rounded-lg bg-[#38BDF8]/12 hover:bg-[#38BDF8]/25 border border-[#38BDF8]/35 text-[#38BDF8] flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  id={`delete-tx-${tx.id}`}
                                  onClick={() => setDeletingTx(editable)}
                                  title="حذف / Delete"
                                  aria-label={`Delete transaction ${tx.customerName}`}
                                  className="w-8 h-8 rounded-lg bg-[#DC2626]/12 hover:bg-[#DC2626]/25 border border-[#DC2626]/35 text-red-400 flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0B0E14] border-t-2 border-[#263042] font-black text-white print:bg-gray-100 print:text-black print:border-black">
                      <td colSpan={4} className="py-3 px-3 text-[13px]">
                        الإجمالي ({filteredTransactions.length} عملية) • Total Transactions
                      </td>
                      <td className="py-3 px-3 text-[12px] text-[#94A3B8] print:text-gray-700">
                        Total EGP
                      </td>
                      <td className="py-3 px-3 text-end ltr-num text-[15px] text-[#10B981] print:text-black">
                        {filteredTotalAmount.toLocaleString('en-US')} EGP
                      </td>
                      {isOwner && <td className="print:hidden" />}
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          {/* Customer Reviews & Average Rating Summary */}
          <section
            id="owner-customer-reviews-section"
            className="carz-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4 print:hidden"
          >
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/45 text-amber-300 flex items-center justify-center shrink-0">
                  <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                </div>
                <BilingualLabel
                  ar="تقييم العملاء وآراؤهم"
                  en="Customer Rating & Reviews"
                  size="md"
                />
              </div>

              {/* Overall Average Rating Pill */}
              <div className="rounded-xl bg-[#1D1810] border border-amber-400/45 px-3.5 py-2 flex items-center gap-2.5">
                <div className="flex items-center gap-1">
                  <span className="ltr-num text-[22px] font-black text-amber-300 leading-none">
                    {reviewsSummary.average !== null
                      ? reviewsSummary.average.toFixed(1)
                      : '—'}
                  </span>
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                </div>
                <div className="h-5 w-px bg-amber-500/30" />
                <span className="text-[11.5px] font-bold text-[#CBD5E1]">
                  <span className="ltr-num font-black text-white">
                    {reviewsSummary.count}
                  </span>{' '}
                  تقييم
                </span>
              </div>
            </div>

            {reviewsSummary.reviews.length === 0 ? (
              <div className="rounded-xl bg-[#0B0E14] border border-[#263042] p-6 text-center flex flex-col items-center gap-2">
                <MessageSquare className="w-6 h-6 text-[#64748B]" />
                <BilingualLabel
                  ar="لا توجد تقييمات من العملاء حتى الآن"
                  en="No customer reviews submitted yet"
                  size="xs"
                  align="center"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {reviewsSummary.reviews.slice(0, 20).map((rev) => (
                  <article
                    key={rev.id}
                    className="rounded-xl bg-[#0B0E14] border border-[#263042] p-3.5 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div dir="ltr" className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-3.5 h-3.5 ${
                              n <= rev.rating
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-[#334155]'
                            }`}
                          />
                        ))}
                        <span className="ltr-num text-[12px] font-black text-amber-300 ml-1.5">
                          {rev.rating}/5
                        </span>
                      </div>
                      <span className="ltr-num text-[11px] font-semibold text-[#94A3B8]">
                        {rev.dateTimeLabel}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[13.5px] font-extrabold text-white">
                        {rev.customerName}
                        {rev.carInfo && (
                          <span className="text-[11.5px] font-semibold text-[#94A3B8]">
                            {' '}
                            • {rev.carInfo}
                          </span>
                        )}
                      </span>
                      <span className="rounded-md bg-[#141923] border border-[#263042] px-2 py-0.5 text-[10.5px] font-bold text-[#38BDF8]">
                        الموظف: {rev.assignedStaffName}
                      </span>
                    </div>

                    {rev.comment && (
                      <p className="text-[12.5px] text-[#E2E8F0] leading-relaxed bg-[#141923] border border-[#263042]/80 rounded-lg px-3 py-2">
                        "{rev.comment}"
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {isOwner && editingTx && (
        <EditTransactionModal
          transaction={editingTx}
          staffSuggestions={staffNameSuggestions}
          onSaved={() =>
            setToastMsg({
              ar: 'تم تعديل العملية بنجاح',
              en: 'Transaction updated',
            })
          }
          onClose={() => setEditingTx(null)}
        />
      )}

      {isOwner && deletingTx && (
        <DeleteTransactionModal
          transaction={deletingTx}
          onDeleted={() =>
            setToastMsg({
              ar: 'تم حذف العملية وإعادة حساب الإيرادات',
              en: 'Transaction deleted & totals recalculated',
            })
          }
          onClose={() => setDeletingTx(null)}
        />
      )}

      {toastMsg &&
        createPortal(
          <div
            id="owner-tx-action-toast"
            role="status"
            className="fixed bottom-24 inset-x-4 z-[120] flex justify-center pointer-events-none print:hidden"
          >
            <div className="rounded-2xl bg-[#10221D] border border-[#10B981]/60 px-4 py-3 shadow-2xl flex items-center gap-2.5 text-[#10B981]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div className="flex flex-col text-start">
                <span className="text-[13px] font-black text-white leading-snug">
                  {toastMsg.ar}
                </span>
                <span dir="ltr" className="text-[11px] font-medium text-[#10B981] leading-tight">
                  {toastMsg.en}
                </span>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
