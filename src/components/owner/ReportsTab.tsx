import { useMemo, useState } from 'react';
import {
  Banknote,
  Calendar,
  Car,
  Footprints,
  Gift,
  History,
  Loader2,
  Smartphone,
  Tag,
  Ticket,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import { getLocalDateKey } from '../../lib/storeInfo';
import type { Booking } from '../../types';

type ReportRangeMode = 'today' | 'yesterday' | 'all' | 'custom';

interface ReportsTabProps {
  bookings: Booking[];
  loading: boolean;
}

function getBookingDateKey(booking: Booking): string {
  const ts = booking.created_at ?? booking.updated_at;
  if (ts && typeof ts.toDate === 'function') {
    return getLocalDateKey(ts.toDate());
  }
  return booking.slot_date || getLocalDateKey(new Date());
}

export function ReportsTab({ bookings, loading }: ReportsTabProps) {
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

  const stats = useMemo(() => {
    const completed = periodBookings.filter((b) => b.status === 'completed');
    const active = periodBookings.filter(
      (b) => b.status === 'waiting' || b.status === 'washing' || b.status === 'ready'
    );
    const cancelled = periodBookings.filter((b) => b.status === 'cancelled');

    const totalRevenue = completed.reduce((sum, b) => sum + b.total_price, 0);
    const appBookings = periodBookings.filter((b) => Boolean(b.user_id)).length;
    const walkIns = periodBookings.filter((b) => !b.user_id).length;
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
      appBookings,
      walkIns,
      freeWashes,
      allTimeCount: bookings.length,
    };
  }, [periodBookings, bookings.length]);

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
          {/* KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Total Revenue */}
            <div className="rounded-2xl p-4 bg-[#10221D] border border-[#10B981]/45 flex items-center justify-between gap-3">
              <div className="flex flex-col gap-1">
                <BilingualLabel
                  ar="إجمالي الإيرادات"
                  en="Total Revenue (Completed)"
                  size="sm"
                  arClassName="text-[#10B981]"
                />
                <span className="ltr-num text-[28px] font-black text-white leading-tight mt-0.5">
                  {stats.totalRevenue.toLocaleString('en-US')}{' '}
                  <span className="text-[14px] font-bold text-[#10B981]">EGP</span>
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 text-[#10B981] flex items-center justify-center shrink-0">
                <Banknote className="w-5 h-5" />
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
                <span className="ltr-num text-[28px] font-black text-white leading-tight mt-0.5">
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
              <span className="ltr-num text-[24px] font-black text-white">
                {stats.totalCount}
              </span>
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

            {/* Channel Breakdown: App vs Walk-In + Free Washes */}
            <div className="h-px bg-[#263042]" />
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-[#0B0E14] border border-[#263042] px-2.5 py-2 flex flex-col items-center text-center gap-1">
                <Smartphone className="w-4 h-4 text-[#38BDF8]" />
                <span className="ltr-num text-[16px] font-black text-white">
                  {stats.appBookings}
                </span>
                <span className="text-[11px] font-bold text-[#94A3B8]">حجز أبليكيشن</span>
              </div>

              <div className="rounded-xl bg-[#0B0E14] border border-[#263042] px-2.5 py-2 flex flex-col items-center text-center gap-1">
                <Footprints className="w-4 h-4 text-amber-400" />
                <span className="ltr-num text-[16px] font-black text-white">
                  {stats.walkIns}
                </span>
                <span className="text-[11px] font-bold text-[#94A3B8]">مباشر Walk-In</span>
              </div>

              <div className="rounded-xl bg-[#0B0E14] border border-[#263042] px-2.5 py-2 flex flex-col items-center text-center gap-1">
                <Gift className="w-4 h-4 text-[#10B981]" />
                <span className="ltr-num text-[16px] font-black text-white">
                  {stats.freeWashes}
                </span>
                <span className="text-[11px] font-bold text-[#94A3B8]">غسلة مجانية</span>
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
                {stats.completed.map((booking) => (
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
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
