import { useMemo } from 'react';
import { Car, MessageSquare, Star, User } from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import { formatDateTimeCairo } from '../../lib/storeInfo';
import type { Booking } from '../../types';

interface ReviewsSectionProps {
  bookings: Booking[];
  loading: boolean;
}

export function ReviewsSection({ bookings, loading }: ReviewsSectionProps) {
  const summary = useMemo(() => {
    const rated = bookings
      .filter((b) => b.ratingSubmitted && typeof b.rating === 'number' && b.rating >= 1)
      .map((b) => {
        const ts = b.ratedAt ?? b.paymentConfirmedAt ?? b.created_at ?? b.updated_at;
        const ms = ts && typeof ts.toDate === 'function' ? ts.toDate().getTime() : 0;
        return {
          id: b.id,
          rating: Math.min(5, Math.max(1, Math.round(b.rating as number))),
          comment: b.reviewComment?.trim() || '',
          customerName: b.customer_name || 'عميل كارز',
          carInfo: b.car_info || '',
          assignedStaffName: b.assignedStaffName?.trim() || '—',
          dateTimeLabel: ms > 0 ? formatDateTimeCairo(new Date(ms)) : '—',
          timestampMs: ms,
        };
      })
      .sort((a, b) => b.timestampMs - a.timestampMs);

    const distribution: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of rated) {
      distribution[r.rating] = (distribution[r.rating] ?? 0) + 1;
    }

    const avg =
      rated.length > 0
        ? Math.round((rated.reduce((s, r) => s + r.rating, 0) / rated.length) * 10) / 10
        : null;

    return { rated, count: rated.length, avg, distribution };
  }, [bookings]);

  if (loading) {
    return (
      <div className="carz-card rounded-2xl p-10 flex items-center justify-center text-amber-300 font-bold text-[14px]">
        جاري التحميل... • Loading...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Average Rating Hero + Star Distribution */}
      <section className="carz-card rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
        <div className="sm:col-span-4 flex flex-col items-center justify-center text-center gap-1.5 sm:border-e sm:border-[#263042] sm:pe-5">
          <span className="ltr-num text-[44px] font-black text-amber-300 leading-none">
            {summary.avg !== null ? summary.avg.toFixed(1) : '—'}
          </span>
          <div dir="ltr" className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                className={`w-4 h-4 ${
                  summary.avg !== null && n <= Math.round(summary.avg)
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-[#334155]'
                }`}
              />
            ))}
          </div>
          <span className="text-[12px] font-bold text-[#94A3B8] mt-1">
            <span className="ltr-num text-white font-black">{summary.count}</span>{' '}
            تقييم • Total Reviews
          </span>
        </div>

        <div className="sm:col-span-8 flex flex-col gap-2">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = summary.distribution[star] ?? 0;
            const pct = summary.count > 0 ? Math.round((count / summary.count) * 100) : 0;
            return (
              <div key={star} className="flex items-center gap-2.5 text-[12px]">
                <span className="ltr-num w-8 font-black text-amber-300 inline-flex items-center gap-1 shrink-0">
                  {star}
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                </span>
                <div className="flex-1 h-2.5 rounded-full bg-[#0B0E14] border border-[#263042] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="ltr-num w-9 text-end font-bold text-[#CBD5E1] shrink-0">
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Reviews Feed */}
      {summary.rated.length === 0 ? (
        <div className="carz-card rounded-2xl p-10 flex flex-col items-center justify-center text-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-amber-300 flex items-center justify-center">
            <MessageSquare className="w-6 h-6" />
          </div>
          <BilingualLabel
            ar="لا توجد تقييمات من العملاء حتى الآن"
            en="No customer reviews submitted yet"
            size="sm"
            align="center"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {summary.rated.map((rev) => (
            <article
              key={rev.id}
              className="carz-card rounded-2xl p-4 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div dir="ltr" className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-4 h-4 ${
                        n <= rev.rating
                          ? 'fill-amber-400 text-amber-400'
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
                <div className="flex items-center gap-1.5 text-[13.5px] font-extrabold text-white min-w-0">
                  <User className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                  <span className="truncate">{rev.customerName}</span>
                </div>
                {rev.carInfo && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#0B0E14] border border-[#263042] px-2 py-0.5 text-[11px] font-semibold text-[#CBD5E1]">
                    <Car className="w-3 h-3 text-[#38BDF8]" />
                    {rev.carInfo}
                  </span>
                )}
              </div>

              {rev.comment && (
                <p className="text-[13px] text-[#E2E8F0] leading-relaxed bg-[#0B0E14] border border-[#263042] rounded-xl px-3 py-2.5">
                  &ldquo;{rev.comment}&rdquo;
                </p>
              )}

              <div className="flex items-center justify-end">
                <span className="rounded-md bg-[#38BDF8]/12 border border-[#38BDF8]/30 px-2 py-0.5 text-[10.5px] font-bold text-[#38BDF8]">
                  الموظف: {rev.assignedStaffName}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
