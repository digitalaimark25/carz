import { useMemo, useState } from 'react';
import {
  Banknote,
  Calendar,
  Car,
  Coffee,
  Footprints,
  Gift,
  History,
  Loader2,
  Smartphone,
  Tag,
  Ticket,
  Wrench,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import { getCafeOrderDateKey } from '../../hooks/useCafe';
import { getLocalDateKey } from '../../lib/storeInfo';
import type { Booking, BookingSource, CafeOrder } from '../../types';

type ReportRangeMode = 'today' | 'yesterday' | 'all' | 'custom';

interface ReportsTabProps {
  bookings: Booking[];
  cafeOrders?: CafeOrder[];
  loading: boolean;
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

function getBookingDateKey(booking: Booking): string {
  const ts = booking.created_at ?? booking.updated_at;
  if (ts && typeof ts.toDate === 'function') {
    return getLocalDateKey(ts.toDate());
  }
  return booking.slot_date || getLocalDateKey(new Date());
}

export function ReportsTab({ bookings, cafeOrders = [], loading }: ReportsTabProps) {
  const [{ todayKey, yesterdayKey }] = useState(() => {
    const now = new Date();
    const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    return {
      todayKey: getLocalDateKey(now),
      yesterdayKey: getLocalDateKey(yest),
    };
  });

  const [mode, setMode] = useState<ReportRangeMode>('today');
  const [customDate, setCustomDate] = useState<string>(todayKey);

  const selectedDateKey =
    mode === 'today' ? todayKey : mode === 'yesterday' ? yesterdayKey : customDate;

  const periodBookings = useMemo(() => {
    if (mode === 'all') return bookings;
    return bookings.filter((b) => getBookingDateKey(b) === selectedDateKey);
  }, [bookings, mode, selectedDateKey]);

  const periodCafeOrders = useMemo(() => {
    if (mode === 'all') return cafeOrders;
    return cafeOrders.filter((o) => getCafeOrderDateKey(o) === selectedDateKey);
  }, [cafeOrders, mode, selectedDateKey]);

  const stats = useMemo(() => {
    const completed = periodBookings.filter((b) => b.status === 'completed');
    const active = periodBookings.filter(
      (b) => b.status === 'waiting' || b.status === 'washing' || b.status === 'ready'
    );
    const cancelled = periodBookings.filter((b) => b.status === 'cancelled');

    const isConfirmedRevenue = (b: Booking) =>
      b.status !== 'cancelled' && (b.status === 'completed' || b.paymentStatus === 'paid');

    const totalRevenue = periodBookings
      .filter(isConfirmedRevenue)
      .reduce((sum, b) => sum + b.total_price, 0);

    const deliveredCafeOrders = periodCafeOrders.filter((o) => o.status === 'delivered');
    const cafeRevenue = deliveredCafeOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    const bySource = {
      online_booking: { cars: 0, revenue: 0 },
      walk_in: { cars: 0, revenue: 0 },
      service_center: { cars: 0, revenue: 0 },
    };

    for (const b of periodBookings) {
      const src: BookingSource = b.source ?? (b.user_id ? 'online_booking' : 'walk_in');
      bySource[src].cars += 1;
      if (isConfirmedRevenue(b)) {
        bySource[src].revenue += b.total_price;
      }
    }

    const freeWashes = periodBookings.filter(
      (b) => b.used_free_wash && b.status !== 'cancelled'
    ).length;

    return {
      completed,
      completedCount: completed.length,
      activeCount: active.length,
      cancelledCount: cancelled.length,
      totalCount: periodBookings.length,
      totalRevenue,
      cafeRevenue,
      cafeOrdersCount: deliveredCafeOrders.length,
      bySource,
      freeWashes,
      allTimeCount: bookings.length,
    };
  }, [periodBookings, periodCafeOrders, bookings.length]);

  return (
    <div className="flex flex-col gap-5">
      {/* Header & Date Selector */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <BilingualLabel ar="التقارير والمبيعات" en="Daily Report & Reservations" size="lg" />
          <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#141923] border border-[#263042] hover:border-[#38BDF8]/50 px-2.5 py-1.5 cursor-pointer">
            <Calendar className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
            <input
              id="report-date-picker"
              type="date"
              dir="ltr"
              value={mode === 'all' ? todayKey : selectedDateKey}
              onChange={(e) => {
                if (e.target.value) {
                  setCustomDate(e.target.value);
                  setMode('custom');
                }
              }}
              className="bg-transparent text-[12px] font-bold text-white outline-none ltr-num cursor-pointer"
            />
          </label>
        </div>

        {/* Quick Period Toggles: Today / Yesterday / All Time */}
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'today', ar: 'النهاردة', en: 'Today' },
              { id: 'yesterday', ar: 'أمس', en: 'Yesterday' },
              { id: 'all', ar: 'الكل', en: 'All Time' },
            ] as const
          ).map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                id={`report-range-${item.id}`}
                type="button"
                onClick={() => setMode(item.id)}
                className={`rounded-xl py-2.5 px-2 border flex flex-col items-center justify-center transition-all cursor-pointer ${
                  active
                    ? 'bg-[#DC2626] border-[#DC2626] text-white shadow-[0_6px_16px_-6px_rgba(220,38,38,0.55)]'
                    : 'bg-[#141923] border-[#263042] hover:border-[#36455E]'
                }`}
              >
                <BilingualLabel
                  ar={item.ar}
                  en={item.en}
                  size="xs"
                  align="center"
                  enClassName={active ? 'text-white/80' : 'text-[#94A3B8]/70'}
                />
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="carz-card rounded-2xl p-10 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
        </div>
      ) : (
        <>
          {/* KPI Cards: Car Wash Revenue, Cafe Revenue & All-Time Reservations */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Car Wash Revenue */}
            <div className="rounded-2xl p-4 bg-[#10221D] border border-[#10B981]/45 flex items-center justify-between gap-3">
              <div className="flex flex-col gap-1">
                <BilingualLabel
                  ar="إيرادات الغسيل"
                  en="Car Wash Revenue"
                  size="sm"
                  arClassName="text-[#10B981]"
                />
                <span className="ltr-num text-[26px] font-black text-white leading-tight mt-0.5">
                  {stats.totalRevenue.toLocaleString('en-US')}{' '}
                  <span className="text-[13px] font-bold text-[#10B981]">EGP</span>
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 text-[#10B981] flex items-center justify-center shrink-0">
                <Banknote className="w-5 h-5" />
              </div>
            </div>

            {/* Cafe Revenue */}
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
                    {stats.cafeOrdersCount}
                  </span>{' '}
                  طلبات مكتملة
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
                <Coffee className="w-5 h-5" />
              </div>
            </div>

            {/* All-Time Reservations */}
            <div className="rounded-2xl p-4 bg-[#131C2B] border border-[#38BDF8]/45 flex items-center justify-between gap-3">
              <div className="flex flex-col gap-1">
                <BilingualLabel
                  ar="كل الحجوزات"
                  en="All-Time Reservations"
                  size="sm"
                  arClassName="text-[#38BDF8]"
                />
                <span className="ltr-num text-[26px] font-black text-white leading-tight mt-0.5">
                  {stats.allTimeCount.toLocaleString('en-US')}
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#38BDF8]/20 border border-[#38BDF8]/40 text-[#38BDF8] flex items-center justify-center shrink-0">
                <History className="w-5 h-5" />
              </div>
            </div>
          </section>

          {/* Total Reservations in Selected Period with Status Mini-Badges */}
          <section className="carz-card rounded-2xl p-4 flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <BilingualLabel ar="إجمالي الحجوزات" en="Total Reservations" size="md" />
              <div className="flex items-center gap-2">
                {stats.freeWashes > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#38BDF8]/12 border border-[#38BDF8]/35 px-2 py-1 text-[11px] font-bold text-[#38BDF8]">
                    <Gift className="w-3 h-3" />
                    <span className="ltr-num">{stats.freeWashes}</span> مجانية
                  </span>
                )}
                <span className="ltr-num text-[24px] font-black text-white">
                  {stats.totalCount}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-[#0B0E14] border border-[#10B981]/35 p-2.5 flex flex-col items-center text-center gap-0.5">
                <span className="ltr-num text-[18px] font-black text-[#10B981]">
                  {stats.completedCount}
                </span>
                <BilingualLabel ar="مكتمل" en="Completed" size="xs" align="center" />
              </div>

              <div className="rounded-xl bg-[#0B0E14] border border-[#38BDF8]/35 p-2.5 flex flex-col items-center text-center gap-0.5">
                <span className="ltr-num text-[18px] font-black text-[#38BDF8]">
                  {stats.activeCount}
                </span>
                <BilingualLabel ar="شغال" en="Active" size="xs" align="center" />
              </div>

              <div className="rounded-xl bg-[#0B0E14] border border-[#DC2626]/35 p-2.5 flex flex-col items-center text-center gap-0.5">
                <span className="ltr-num text-[18px] font-black text-red-400">
                  {stats.cancelledCount}
                </span>
                <BilingualLabel ar="ملغي" en="Cancelled" size="xs" align="center" />
              </div>
            </div>
          </section>

          {/* Source Breakdown: Online Bookings vs Walk-ins vs Service Center (Cars + Revenue) */}
          <section className="carz-card rounded-2xl p-4 flex flex-col gap-3">
            <BilingualLabel
              ar="توزيع العربيات والإيرادات حسب المصدر"
              en="Cars & Revenue by Source"
              size="md"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* Online Bookings */}
              <div className="rounded-xl bg-[#0B0E14] border border-[#38BDF8]/35 p-3.5 flex items-center justify-between sm:flex-col sm:items-start gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center shrink-0">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <BilingualLabel ar="حجز أونلاين" en="Online Bookings" size="xs" />
                </div>
                <div className="flex flex-col items-end sm:items-start sm:pt-1">
                  <span className="ltr-num text-[18px] font-black text-white leading-tight">
                    {stats.bySource.online_booking.cars}{' '}
                    <span className="text-[11px] font-bold text-[#94A3B8]">cars</span>
                  </span>
                  <span className="ltr-num text-[13px] font-extrabold text-[#38BDF8]">
                    {stats.bySource.online_booking.revenue.toLocaleString('en-US')} EGP
                  </span>
                </div>
              </div>

              {/* Walk-ins */}
              <div className="rounded-xl bg-[#0B0E14] border border-[#2D3B52] p-3.5 flex items-center justify-between sm:flex-col sm:items-start gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#1A2233] text-[#CBD5E1] flex items-center justify-center shrink-0">
                    <Footprints className="w-4 h-4" />
                  </div>
                  <BilingualLabel ar="عميل مباشر" en="Walk-ins" size="xs" />
                </div>
                <div className="flex flex-col items-end sm:items-start sm:pt-1">
                  <span className="ltr-num text-[18px] font-black text-white leading-tight">
                    {stats.bySource.walk_in.cars}{' '}
                    <span className="text-[11px] font-bold text-[#94A3B8]">cars</span>
                  </span>
                  <span className="ltr-num text-[13px] font-extrabold text-[#10B981]">
                    {stats.bySource.walk_in.revenue.toLocaleString('en-US')} EGP
                  </span>
                </div>
              </div>

              {/* Neighboring Service Center */}
              <div className="rounded-xl bg-[#0B0E14] border border-amber-500/40 p-3.5 flex items-center justify-between sm:flex-col sm:items-start gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                    <Wrench className="w-4 h-4" />
                  </div>
                  <BilingualLabel
                    ar="مركز الصيانة"
                    en="Service Center"
                    size="xs"
                    arClassName="text-amber-300"
                  />
                </div>
                <div className="flex flex-col items-end sm:items-start sm:pt-1">
                  <span className="ltr-num text-[18px] font-black text-white leading-tight">
                    {stats.bySource.service_center.cars}{' '}
                    <span className="text-[11px] font-bold text-[#94A3B8]">cars</span>
                  </span>
                  <span className="ltr-num text-[13px] font-extrabold text-amber-300">
                    {stats.bySource.service_center.revenue.toLocaleString('en-US')} EGP
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Completed Bookings List for Selected Period */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <BilingualLabel ar="الغسلات المكتملة" en="Completed Washes" size="md" />
              <span className="ltr-num text-[12px] font-bold text-[#10B981]">
                {stats.completedCount} Done
              </span>
            </div>

            {stats.completed.length === 0 ? (
              <div className="carz-card rounded-2xl p-8 text-center flex flex-col items-center gap-2">
                <Ticket className="w-7 h-7 text-[#94A3B8]/50" />
                <BilingualLabel
                  ar="مفيش غسلات مكتملة في الفترة دي"
                  en="No completed bookings for this period"
                  size="sm"
                  align="center"
                  arClassName="text-[#94A3B8]"
                />
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {stats.completed.map((booking) => {
                  const sourceMeta =
                    SOURCE_LABELS[booking.source] ?? SOURCE_LABELS.walk_in;
                  const SourceIcon = sourceMeta.icon;

                  return (
                    <div
                      key={booking.id}
                      className="carz-card rounded-2xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="ltr-num text-[13px] font-black text-[#38BDF8]">
                            {booking.ticket_code}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[13px] font-bold text-white truncate">
                            <Car className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                            {booking.car_info || 'سيارة'}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${sourceMeta.badgeClass}`}
                          >
                            <SourceIcon className="w-2.5 h-2.5" />
                            {sourceMeta.ar}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[12px] font-semibold text-[#CBD5E1]">
                            {booking.service_name_ar}
                          </span>
                          {booking.discount_code && (booking.discount_amount ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#10B981]/15 border border-[#10B981]/35 px-1.5 py-0.5 text-[10px] font-bold text-[#10B981] ltr-num">
                              <Tag className="w-2.5 h-2.5" />
                              {booking.discount_code} (-{booking.discount_amount} EGP)
                            </span>
                          )}
                          {booking.used_free_wash && (
                            <span className="rounded-md bg-[#38BDF8]/15 border border-[#38BDF8]/35 px-1.5 py-0.5 text-[10px] font-bold text-[#38BDF8]">
                              FREE WASH
                            </span>
                          )}
                        </div>
                      </div>

                      <span className="ltr-num text-[16px] font-black text-[#10B981] shrink-0">
                        {booking.total_price} EGP
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
