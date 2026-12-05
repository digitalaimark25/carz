import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Car, Loader2, Sparkles, Star } from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import {
  dismissBookingRating,
  submitBookingRating,
} from '../../hooks/useBookings';
import type { BilingualMessage, Booking } from '../../types';

interface WashRatingModalProps {
  booking: Booking;
  onSubmitted: () => void;
}

const RATING_LABELS: Record<number, { ar: string; en: string; colorClass: string }> = {
  1: { ar: 'سيء', en: 'Poor', colorClass: 'text-red-400' },
  2: { ar: 'مقبول', en: 'Fair', colorClass: 'text-orange-400' },
  3: { ar: 'جيد', en: 'Good', colorClass: 'text-amber-300' },
  4: { ar: 'جيد جداً', en: 'Very Good', colorClass: 'text-[#38BDF8]' },
  5: { ar: 'ممتاز', en: 'Excellent', colorClass: 'text-[#10B981]' },
};

function formatBookingDateLabel(booking: Booking): string {
  if (booking.slot_date) return booking.slot_date;
  const ts = booking.created_at ?? booking.updated_at;
  if (ts && typeof ts.toDate === 'function') {
    return ts.toDate().toLocaleDateString('en-GB');
  }
  return '';
}

export function WashRatingModal({ booking, onSubmitted }: WashRatingModalProps) {
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const [error, setError] = useState<BilingualMessage | null>(null);

  const dateLabel = formatBookingDateLabel(booking);
  const feedbackMeta = rating >= 1 && rating <= 5 ? RATING_LABELS[rating] : null;

  const handleSubmit = async () => {
    if (rating < 1 || rating > 5) return;
    setSubmitting(true);
    setError(null);
    try {
      await submitBookingRating(booking.id, rating, comment);
      onSubmitted();
    } catch (err) {
      console.error('[Carz Rating] Submit failed:', err);
      setError({
        ar: 'معرفناش نبعت التقييم دلوقتي، جرب تاني',
        en: 'Could not submit rating — please try again',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = async () => {
    setDismissing(true);
    setError(null);
    try {
      await dismissBookingRating(booking.id);
    } catch (err) {
      console.error('[Carz Rating] Dismiss failed:', err);
    } finally {
      setDismissing(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        id="wash-rating-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Rate your Carz wash"
        className="w-full max-w-md max-h-[88dvh] rounded-3xl bg-[#141923] border border-amber-400/45 flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="shrink-0 px-5 pt-5 pb-4 bg-gradient-to-b from-[#1D1812] to-[#141923] border-b border-[#263042] text-center flex flex-col items-center gap-2">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/45 text-amber-300 flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </div>

          <h2 className="text-[17px] font-black text-white leading-snug">
            إيه رأيك في غسلة عربيتك النهاردة؟ ✨
          </h2>
          <p dir="ltr" className="text-[12.5px] font-semibold text-[#94A3B8]">
            How was your wash at Carz? ✨
          </p>

          <div className="inline-flex items-center gap-2 rounded-xl bg-[#0B0E14] border border-[#263042] px-3 py-1.5 mt-1 text-[12px]">
            <Car className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
            <span className="font-bold text-white truncate max-w-[170px]">
              {booking.car_info || 'سيارتك'}
            </span>
            {dateLabel && (
              <>
                <span className="text-[#475569]">•</span>
                <span className="ltr-num text-[#94A3B8] font-semibold">{dateLabel}</span>
              </>
            )}
          </div>
        </div>

        {/* Body: 1-5 Star Selector + Optional Comment */}
        <div className="flex-1 min-h-0 app-scroll px-5 py-5 flex flex-col gap-4">
          <div className="flex flex-col items-center gap-2.5">
            <div dir="ltr" className="flex items-center justify-center gap-2">
              {[1, 2, 3, 4, 5].map((starNum) => {
                const active = starNum <= rating;
                return (
                  <button
                    key={starNum}
                    id={`wash-rating-star-${starNum}`}
                    type="button"
                    onClick={() => setRating(starNum)}
                    aria-label={`${starNum} stars`}
                    className="p-1.5 rounded-xl transition-transform active:scale-90 hover:scale-110 cursor-pointer"
                  >
                    <Star
                      className={`w-10 h-10 transition-colors ${
                        active
                          ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.5)]'
                          : 'text-[#334155] hover:text-amber-300/60'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="min-h-[24px] flex items-center justify-center">
              {feedbackMeta ? (
                <span className={`text-[14px] font-black ${feedbackMeta.colorClass}`}>
                  {feedbackMeta.ar} • <span dir="ltr">{feedbackMeta.en}</span>
                </span>
              ) : (
                <span className="text-[12px] font-semibold text-[#94A3B8]">
                  اختار عدد النجوم • Tap a star to rate
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="wash-rating-comment">
              <BilingualLabel
                ar="ملاحظات إضافية (اختياري)"
                en="Optional Comment"
                size="xs"
              />
            </label>
            <textarea
              id="wash-rating-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="اكتب ملاحظاتك أو رأيك في الخدمة (اختياري) / Write a comment (optional)..."
              className="carz-input w-full rounded-xl px-3.5 py-2.5 text-[16px] font-medium resize-none"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/40 px-3.5 py-2.5">
              <BilingualLabel
                ar={error.ar}
                en={error.en}
                size="xs"
                arClassName="text-red-300"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="shrink-0 px-5 py-4 border-t border-[#263042] bg-[#141923] flex flex-col gap-2">
          <button
            id="wash-rating-submit-btn"
            type="button"
            disabled={rating < 1 || submitting || dismissing}
            onClick={() => void handleSubmit()}
            className="carz-btn-primary w-full rounded-xl py-3.5 px-4 flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin text-white" />}
            <BilingualLabel
              ar="إرسال التقييم"
              en="Submit Rating"
              size="sm"
              align="center"
              enClassName="text-white/80"
            />
          </button>

          <button
            id="wash-rating-skip-btn"
            type="button"
            disabled={submitting || dismissing}
            onClick={() => void handleSkip()}
            className="w-full rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#94A3B8]/50 py-2.5 px-4 flex items-center justify-center gap-2 text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
          >
            {dismissing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span className="text-[13px] font-bold">تخطي • Skip</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
