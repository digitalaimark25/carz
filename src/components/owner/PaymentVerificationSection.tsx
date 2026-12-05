import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Car,
  Check,
  Clock,
  Eye,
  Loader2,
  Phone,
  ShieldAlert,
  Smartphone,
  User,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import { useAuth } from '../../context/useAuth';
import {
  confirmBookingPayment,
  rejectBookingPayment,
} from '../../hooks/useBookings';
import { formatPhoneDisplay } from '../../lib/phoneAuth';
import type { Booking, StaffActor } from '../../types';

interface PaymentVerificationSectionProps {
  bookings: Booking[];
}

function formatSubmittedTime(booking: Booking): string {
  const ts = booking.paymentSubmittedAt ?? booking.updated_at;
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return ts.toDate().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function PaymentVerificationSection({
  bookings,
}: PaymentVerificationSectionProps) {
  const { profile } = useAuth();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewBooking, setPreviewBooking] = useState<Booking | null>(null);

  const staffActor: StaffActor | undefined = profile
    ? {
        id: profile.phone || profile.uid,
        name: profile.full_name || 'المالك',
      }
    : undefined;

  const pendingPayments = useMemo(
    () => bookings.filter((b) => b.paymentStatus === 'pending_verification'),
    [bookings]
  );

  if (pendingPayments.length === 0) return null;

  const handleConfirm = async (bookingId: string) => {
    setBusyId(bookingId);
    try {
      await confirmBookingPayment(bookingId, staffActor);
      if (previewBooking?.id === bookingId) setPreviewBooking(null);
    } catch (err) {
      console.error('[Carz Owner] Confirm payment error:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (bookingId: string) => {
    setBusyId(bookingId);
    try {
      await rejectBookingPayment(bookingId);
      if (previewBooking?.id === bookingId) setPreviewBooking(null);
    } catch (err) {
      console.error('[Carz Owner] Reject payment error:', err);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <section
        id="owner-pending-payments-section"
        className="rounded-2xl p-4 bg-[#131C2B] border border-[#38BDF8]/55 flex flex-col gap-3.5 shadow-[0_10px_28px_-14px_rgba(56,189,248,0.45)]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#38BDF8]/20 border border-[#38BDF8]/40 text-[#38BDF8] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <BilingualLabel
              ar="مراجعة التحويلات"
              en="Pending Payment Confirmations"
              size="md"
              arClassName="text-[#38BDF8]"
            />
          </div>

          <span className="ltr-num rounded-full bg-[#DC2626] text-white px-2.5 py-0.5 text-[12px] font-black">
            {pendingPayments.length}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {pendingPayments.map((booking) => {
            const isBusy = busyId === booking.id;
            const isInstaPay = booking.paymentMethod === 'instapay';

            return (
              <article
                key={booking.id}
                className="rounded-2xl p-3.5 bg-[#0B0E14] border border-[#263042] flex flex-col gap-3"
              >
                {/* Top Row: Amount + Method + Timestamp */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold ${
                        isInstaPay
                          ? 'bg-[#38BDF8]/15 border-[#38BDF8]/45 text-[#38BDF8]'
                          : 'bg-[#DC2626]/15 border-[#DC2626]/45 text-red-300'
                      }`}
                    >
                      {isInstaPay ? (
                        <Smartphone className="w-3.5 h-3.5" />
                      ) : (
                        <Wallet className="w-3.5 h-3.5" />
                      )}
                      <span dir="ltr">{isInstaPay ? 'InstaPay' : 'Vodafone Cash'}</span>
                    </span>
                    <span className="ltr-num text-[12px] font-bold text-[#94A3B8] inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatSubmittedTime(booking)}
                    </span>
                  </div>

                  <span className="ltr-num text-[18px] font-black text-[#10B981] shrink-0">
                    {booking.total_price} EGP
                  </span>
                </div>

                {/* Car Info + Customer Details */}
                <div className="flex flex-col gap-1.5 text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-extrabold text-white truncate">
                      <Car className="w-4 h-4 text-[#38BDF8] shrink-0" />
                      {booking.car_info || 'سيارة'}
                    </span>
                    <span className="ltr-num text-[12px] font-black text-[#94A3B8]">
                      {booking.ticket_code}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-[#CBD5E1] font-semibold">
                      <User className="w-3.5 h-3.5 text-[#94A3B8]" />
                      {booking.customer_name || 'عميل'}
                    </span>
                    {booking.customer_phone && (
                      <a
                        href={`tel:${booking.customer_phone}`}
                        className="inline-flex items-center gap-1 text-[#38BDF8] font-bold hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span className="ltr-num">
                          {formatPhoneDisplay(booking.customer_phone)}
                        </span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Clickable Screenshot Thumbnail */}
                {booking.paymentScreenshot && (
                  <button
                    id={`view-receipt-${booking.id}`}
                    type="button"
                    onClick={() => setPreviewBooking(booking)}
                    className="group relative rounded-xl overflow-hidden border border-[#263042] hover:border-[#38BDF8] bg-[#141923] h-32 w-full flex items-center justify-center cursor-pointer"
                  >
                    <img
                      src={booking.paymentScreenshot}
                      alt={`Receipt ${booking.ticket_code}`}
                      className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
                    />
                    <span className="absolute bottom-2 inset-x-2 rounded-lg bg-black/75 backdrop-blur-sm px-2.5 py-1.5 flex items-center justify-center gap-1.5 text-[12px] font-bold text-white">
                      <Eye className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>عرض الإيصال</span>
                      <span dir="ltr" className="text-[10px] text-[#94A3B8]">
                        • View Screenshot
                      </span>
                    </span>
                  </button>
                )}

                {/* Confirm / Reject Buttons */}
                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <button
                    id={`confirm-payment-${booking.id}`}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleConfirm(booking.id)}
                    className="rounded-xl bg-[#10B981] hover:bg-emerald-600 text-[#0B0E14] py-2.5 px-3 flex items-center justify-center gap-1.5 font-black transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4 stroke-[3]" />
                    )}
                    <span className="inline-flex flex-col items-start text-start">
                      <span className="text-[13px] font-black leading-tight">
                        تأكيد الاستلام
                      </span>
                      <span dir="ltr" className="text-[9.5px] font-bold opacity-80 leading-tight">
                        Confirm Payment
                      </span>
                    </span>
                  </button>

                  <button
                    id={`reject-payment-${booking.id}`}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleReject(booking.id)}
                    className="rounded-xl bg-[#DC2626]/15 border border-[#DC2626]/50 hover:bg-[#DC2626]/25 text-red-300 py-2.5 px-3 flex items-center justify-center gap-1.5 font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                    <BilingualLabel
                      ar="رفض الإيصال"
                      en="Reject"
                      size="xs"
                      arClassName="text-red-300"
                    />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Full-Size Receipt Modal (Portaled to body) */}
      {previewBooking &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Receipt Preview"
            className="fixed inset-0 z-[110] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          >
            <div className="bg-[#141923] border border-[#263042] rounded-2xl w-full max-w-lg max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl">
              <div className="shrink-0 px-4 py-3 border-b border-[#263042] flex items-center justify-between gap-2">
                <div className="flex flex-col">
                  <span className="text-[14px] font-extrabold text-white">
                    {previewBooking.car_info} •{' '}
                    <span className="ltr-num text-[#10B981]">
                      {previewBooking.total_price} EGP
                    </span>
                  </span>
                  <span dir="ltr" className="text-[11px] text-[#94A3B8]">
                    {previewBooking.ticket_code} •{' '}
                    {previewBooking.paymentMethod === 'instapay'
                      ? 'InstaPay'
                      : 'Vodafone Cash'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewBooking(null)}
                  aria-label="Close"
                  className="w-9 h-9 rounded-xl bg-[#0B0E14] border border-[#263042] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 min-h-0 app-scroll p-3 bg-[#0B0E14] flex items-center justify-center">
                {previewBooking.paymentScreenshot && (
                  <img
                    src={previewBooking.paymentScreenshot}
                    alt="Full payment receipt"
                    className="max-w-full max-h-[62dvh] object-contain rounded-lg"
                  />
                )}
              </div>

              <div className="shrink-0 p-3.5 border-t border-[#263042] bg-[#141923] grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busyId === previewBooking.id}
                  onClick={() => handleConfirm(previewBooking.id)}
                  className="rounded-xl bg-[#10B981] hover:bg-emerald-600 text-[#0B0E14] py-3 px-3 flex items-center justify-center gap-1.5 font-black cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>تأكيد الاستلام</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === previewBooking.id}
                  onClick={() => handleReject(previewBooking.id)}
                  className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white py-3 px-3 flex items-center justify-center gap-1.5 font-bold cursor-pointer disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" />
                  <span>رفض الإيصال</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
