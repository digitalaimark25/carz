import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquareText,
  Sparkles,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import { updateBookingSpecialRequest } from '../../hooks/useBookings';
import { formatSlotDateBadge } from '../../lib/storeInfo';
import type { BilingualMessage } from '../../types';

export interface ConfirmedBookingSummary {
  bookingId: string;
  ticketCode: string;
  slotDate: string;
  slotTime: string;
  serviceAr: string;
  serviceEn: string;
}

interface BookingConfirmationModalProps {
  booking: ConfirmedBookingSummary;
  onNoteSaved: () => void;
  onClose: () => void;
}

const MAX_REQUEST_LENGTH = 300;

export function BookingConfirmationModal({
  booking,
  onNoteSaved,
  onClose,
}: BookingConfirmationModalProps) {
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<BilingualMessage | null>(null);

  const trimmedNote = note.trim();
  const hasNote = trimmedNote.length > 0;
  const dateBadge = formatSlotDateBadge(booking.slotDate) ?? booking.slotDate;

  const handleSaveNote = async () => {
    if (!hasNote) {
      onClose();
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await updateBookingSpecialRequest(booking.bookingId, trimmedNote);
      onNoteSaved();
      onClose();
    } catch (err) {
      console.error('[Carz] Failed saving specialRequest:', err);
      setError({
        ar: 'معرفناش نحفظ الملاحظة دلوقتي، جرب تاني أو اضغط تخطي',
        en: 'Could not save your note — please try again or tap Skip',
      });
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[105] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        id="booking-confirmation-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Booking confirmed"
        className="w-full max-w-md max-h-[90dvh] rounded-3xl bg-[#141923] border border-[#10B981]/50 flex flex-col overflow-hidden shadow-[0_24px_60px_-16px_rgba(16,185,129,0.35)]"
      >
        {/* Header with Animated Green Check / Sparkle Icon */}
        <div className="shrink-0 px-5 pt-6 pb-4 bg-gradient-to-b from-[#0E241E] to-[#141923] border-b border-[#263042] text-center flex flex-col items-center gap-2.5">
          <div className="relative flex items-center justify-center">
            <span className="absolute inline-flex h-16 w-16 rounded-full bg-[#10B981]/25 animate-ping opacity-60" />
            <div className="relative w-14 h-14 rounded-2xl bg-[#10B981]/20 border border-[#10B981]/55 text-[#10B981] flex items-center justify-center shadow-[0_0_24px_-4px_rgba(16,185,129,0.65)]">
              <CheckCircle2 className="w-8 h-8 stroke-[2.2]" />
            </div>
            <Sparkles className="w-4 h-4 text-amber-300 absolute -top-1 -right-2 animate-pulse" />
          </div>

          <h2 className="text-[19px] font-black text-white leading-snug">
            تم تأكيد حجزك بنجاح! ✨
          </h2>
          <p dir="ltr" className="text-[13px] font-bold text-[#10B981]">
            Booking Confirmed! ✨
          </p>

          <div className="flex flex-col gap-0.5 max-w-xs">
            <p className="text-[12.5px] font-semibold text-[#E2E8F0] leading-relaxed">
              يسعدنا استقبالك والاهتمام بعربيتك في <span dir="ltr">Carz</span>.
            </p>
            <p dir="ltr" className="text-[11px] font-medium text-[#94A3B8] leading-snug">
              We can&apos;t wait to welcome you and take great care of your car at Carz.
            </p>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 app-scroll px-5 py-4 flex flex-col gap-4">
          {/* Compact Confirmed Summary Pill */}
          <div className="rounded-2xl bg-[#0B0E14] border border-[#263042] p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="ltr-num text-[13px] font-black text-[#10B981] bg-[#10B981]/15 border border-[#10B981]/35 rounded-lg px-2 py-0.5">
                {booking.ticketCode}
              </span>
              <div className="flex items-center gap-2 text-[11.5px] font-bold text-[#E2E8F0]">
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="w-3.5 h-3.5 text-[#38BDF8]" />
                  {dateBadge}
                </span>
                <span className="text-[#475569]">•</span>
                <span className="inline-flex items-center gap-1 ltr-num text-[#38BDF8]">
                  <Clock className="w-3.5 h-3.5" />
                  {booking.slotTime}
                </span>
              </div>
            </div>

            <div className="border-t border-[#263042]/70 pt-2">
              <BilingualLabel
                ar={booking.serviceAr}
                en={booking.serviceEn}
                size="xs"
              />
            </div>
          </div>

          {/* Optional Special Request Input Box */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="booking-special-request-input"
              className="flex items-start gap-2"
            >
              <MessageSquareText className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <div className="flex flex-col text-start">
                <span className="text-[13px] font-extrabold text-white leading-snug">
                  هل تحب نركز على حاجة معينة في عربيتك؟{' '}
                  <span className="text-[#94A3B8] font-semibold">(اختياري)</span>
                </span>
                <span dir="ltr" className="text-[11px] font-medium text-[#94A3B8] leading-snug">
                  Anything specific you&apos;d like us to focus on? (Optional)
                </span>
              </div>
            </label>

            <textarea
              id="booking-special-request-input"
              rows={3}
              maxLength={MAX_REQUEST_LENGTH}
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                if (error) setError(null);
              }}
              placeholder="مثلاً: التركيز على الشنطة، الكراسي، أو بقعة معينة... / e.g., Focus on the trunk, front seats, or a specific stain..."
              className="carz-input w-full rounded-2xl px-3.5 py-3 text-[16px] leading-relaxed resize-none"
            />

            <div className="flex items-center justify-end">
              <span className="ltr-num text-[11px] font-semibold text-[#64748B]">
                {note.length} / {MAX_REQUEST_LENGTH}
              </span>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/40 px-3.5 py-2.5"
            >
              <BilingualLabel
                ar={error.ar}
                en={error.en}
                size="xs"
                arClassName="text-red-300"
                enClassName="text-red-200/75"
              />
            </div>
          )}
        </div>

        {/* Action Buttons Footer */}
        <div className="shrink-0 px-5 py-4 border-t border-[#263042] bg-[#141923] flex flex-col gap-2.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {hasNote && (
            <button
              id="save-special-request-btn"
              type="button"
              disabled={saving}
              onClick={() => void handleSaveNote()}
              className="w-full rounded-2xl bg-[#10B981] hover:bg-emerald-500 disabled:opacity-55 text-[#0B0E14] py-3.5 px-4 flex items-center justify-center gap-2 font-black text-[14.5px] transition-colors cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              )}
              <span>حفظ الملاحظة والمتابعة • Save Note &amp; Done</span>
            </button>
          )}

          <button
            id="skip-special-request-btn"
            type="button"
            disabled={saving}
            onClick={onClose}
            className={`w-full rounded-2xl py-3 px-4 flex items-center justify-center gap-2 font-extrabold text-[14px] transition-colors cursor-pointer ${
              hasNote
                ? 'bg-[#0B0E14] border border-[#263042] text-[#CBD5E1] hover:text-white hover:border-[#3B4A66]'
                : 'bg-[#10B981] hover:bg-emerald-500 text-[#0B0E14] font-black py-3.5'
            }`}
          >
            <span>تم / تخطي • Done / Skip</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
