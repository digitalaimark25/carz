import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Banknote,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  ImagePlus,
  Loader2,
  Send,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import {
  INSTAPAY_PAYMENT_LINK,
  VODAFONE_CASH_NUMBER,
} from '../../config/paymentConfig';
import {
  submitCashPayment,
  submitDigitalPayment,
} from '../../hooks/useBookings';
import { compressScreenshotToDataUrl } from '../../lib/imageCompress';
import type { BilingualMessage, Booking, PaymentMethod } from '../../types';

interface PickupPaymentCardProps {
  booking: Booking;
  cafeWashBillTotal?: number;
}

const METHOD_TILES: Array<{
  id: PaymentMethod;
  ar: string;
  en: string;
  icon: typeof Banknote;
}> = [
  { id: 'cash', ar: 'كاش', en: 'Cash', icon: Banknote },
  { id: 'instapay', ar: 'إنستاباي', en: 'InstaPay', icon: Smartphone },
  { id: 'vodafone_cash', ar: 'فودافون كاش', en: 'Vodafone Cash', icon: Wallet },
];

export function PickupPaymentCard({
  booking,
  cafeWashBillTotal = 0,
}: PickupPaymentCardProps) {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(
    booking.paymentMethod || 'cash'
  );
  const [changingCash, setChangingCash] = useState(false);
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<BilingualMessage | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const payStatus = booking.paymentStatus ?? 'unpaid';
  const finalAmountDue = booking.total_price + Math.max(0, cafeWashBillTotal);

  // Free wash with 0 EGP due and no cafe bill -> no payment needed
  if (finalAmountDue <= 0) {
    return (
      <section className="rounded-2xl p-4 bg-[#10221D] border border-[#10B981]/45 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#10B981]/20 text-[#10B981] flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-5 h-5" />
        </div>
        <BilingualLabel
          ar="غسلة مجانية — لا يوجد مبلغ مطلوب"
          en="Free Wash — 0 EGP Due"
          size="sm"
          arClassName="text-[#10B981]"
        />
      </section>
    );
  }

  // Already paid & confirmed
  if (payStatus === 'paid') {
    const methodText =
      booking.paymentMethod === 'instapay'
        ? 'InstaPay'
        : booking.paymentMethod === 'vodafone_cash'
          ? 'Vodafone Cash'
          : 'Cash';
    return (
      <section className="rounded-2xl p-4 bg-[#10221D] border border-[#10B981]/55 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#10B981]/20 text-[#10B981] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <BilingualLabel
            ar="تم تأكيد الدفع بنجاح"
            en={`Payment Confirmed • ${methodText}`}
            size="sm"
            arClassName="text-[#10B981]"
          />
        </div>
        <span className="ltr-num text-[16px] font-black text-white shrink-0">
          {finalAmountDue} EGP
        </span>
      </section>
    );
  }

  // Digital transfer submitted — awaiting owner confirmation
  if (payStatus === 'pending_verification') {
    return (
      <section className="rounded-2xl p-4 bg-[#131C2B] border border-[#38BDF8]/55 flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#38BDF8]/20 text-[#38BDF8] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-1 min-w-0">
            <BilingualLabel
              ar="تم إرسال إيصال الدفع وفي انتظار تأكيد الإدارة"
              en="Payment receipt submitted — awaiting owner confirmation"
              size="sm"
              arClassName="text-[#38BDF8]"
            />
          </div>
        </div>

        {booking.paymentScreenshot && (
          <div className="rounded-xl overflow-hidden border border-[#263042] bg-[#0B0E14] max-h-44 flex items-center justify-center">
            <img
              src={booking.paymentScreenshot}
              alt="Submitted payment receipt"
              className="w-full h-40 object-contain"
            />
          </div>
        )}
      </section>
    );
  }

  // Cash selected — awaiting pickup collection (unless user clicks Change Method)
  if (payStatus === 'cash_pending' && !changingCash) {
    return (
      <section className="carz-card rounded-2xl p-4 border-amber-500/40 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
              <Banknote className="w-5 h-5" />
            </div>
            <BilingualLabel
              ar="تم اختيار الدفع كاش عند الاستلام"
              en={`Cash Selected • Pay ${finalAmountDue} EGP at Pickup`}
              size="sm"
              arClassName="text-amber-300"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setChangingCash(true)}
          className="text-[12px] font-bold text-[#38BDF8] hover:underline self-start cursor-pointer"
        >
          تغيير طريقة الدفع • Change Payment Method
        </button>
      </section>
    );
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setCompressing(true);

    try {
      const compressed = await compressScreenshotToDataUrl(file, 900, 0.7);
      setScreenshotDataUrl(compressed);
    } catch (err) {
      console.error('[Carz] Screenshot compression failed:', err);
      const code = err instanceof Error ? err.message : '';
      if (code === 'INVALID_MIME_TYPE') {
        setError({
          ar: 'يرجى رفع صورة بصيغة JPG أو PNG أو WebP فقط',
          en: 'Please upload a valid JPG, PNG, or WebP image only',
        });
      } else if (code === 'IMAGE_TOO_LARGE' || code === 'RAW_FILE_TOO_LARGE') {
        setError({
          ar: 'حجم الصورة كبير جداً، يرجى اختيار لقطة شاشة أصغر',
          en: 'Image is too large — please choose a smaller screenshot',
        });
      } else {
        setError({
          ar: 'معرفناش نقرأ الصورة، جرب صورة تانية',
          en: 'Could not process image — try another screenshot',
        });
      }
    } finally {
      setCompressing(false);
    }
  };

  const handleCopyVodafone = async () => {
    try {
      await navigator.clipboard.writeText(VODAFONE_CASH_NUMBER);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleConfirmCash = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await submitCashPayment(booking.id);
      setChangingCash(false);
    } catch (err) {
      console.error('[Carz] Cash confirmation failed:', err);
      setError({
        ar: 'حصلت مشكلة، جرب تاني',
        en: 'Could not save payment method — please retry',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitDigital = async () => {
    if (!screenshotDataUrl || selectedMethod === 'cash') return;
    setError(null);
    setSubmitting(true);
    try {
      await submitDigitalPayment(booking.id, selectedMethod, screenshotDataUrl);
      setScreenshotDataUrl(null);
      setChangingCash(false);
    } catch (err) {
      console.error('[Carz] Digital payment submission failed:', err);
      setError({
        ar: 'معرفناش نبعت الإيصال، جرب تاني',
        en: 'Could not submit receipt — please retry',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="pickup-payment-card"
      className="carz-card rounded-2xl p-4 sm:p-5 border-[#10B981]/45 flex flex-col gap-4"
    >
      {/* Header + Amount Due */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <BilingualLabel ar="طريقة الدفع" en="Payment Method" size="md" />
          {cafeWashBillTotal > 0 && (
            <span className="ltr-num text-[11px] font-bold text-amber-300">
              غسيل {booking.total_price} + كافيه {cafeWashBillTotal} EGP
            </span>
          )}
        </div>
        <div className="rounded-xl bg-[#0B0E14] border border-[#263042] px-3 py-1.5 text-end shrink-0">
          <span className="ltr-num text-[18px] font-black text-[#10B981] block leading-none">
            {finalAmountDue} EGP
          </span>
          <span dir="ltr" className="text-[10px] font-semibold text-[#94A3B8]/80">
            Total Due
          </span>
        </div>
      </div>

      {/* Rejection Notice if previous receipt was rejected */}
      {payStatus === 'rejected' && (
        <div
          role="alert"
          className="rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/45 px-3.5 py-2.5 flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <BilingualLabel
            ar="تم رفض الإيصال السابق — يرجى إرفاق صورة واضحة وصحيحة للتحويل"
            en="Previous receipt was rejected — please upload a clearer/valid screenshot"
            size="xs"
            arClassName="text-red-300"
            enClassName="text-red-200/75"
          />
        </div>
      )}

      {/* 3 Payment Method Selector Tiles */}
      <div className="grid grid-cols-3 gap-2">
        {METHOD_TILES.map((tile) => {
          const Icon = tile.icon;
          const active = selectedMethod === tile.id;
          return (
            <button
              key={tile.id}
              id={`pay-method-${tile.id}`}
              type="button"
              onClick={() => {
                setSelectedMethod(tile.id);
                setError(null);
              }}
              aria-pressed={active}
              className={`rounded-xl p-3 border-2 flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer ${
                active
                  ? 'bg-[#38BDF8]/15 border-[#38BDF8] shadow-[0_6px_16px_-8px_rgba(56,189,248,0.55)]'
                  : 'bg-[#0B0E14] border-[#263042] hover:border-[#36455E]'
              }`}
            >
              <Icon
                className={`w-5 h-5 ${active ? 'text-[#38BDF8]' : 'text-[#94A3B8]'}`}
              />
              <BilingualLabel
                ar={tile.ar}
                en={tile.en}
                size="xs"
                align="center"
                arClassName={active ? 'text-[#38BDF8]' : 'text-white'}
              />
            </button>
          );
        })}
      </div>

      {/* Option 1: Cash */}
      {selectedMethod === 'cash' && (
        <button
          id="confirm-cash-payment-btn"
          type="button"
          disabled={submitting}
          onClick={handleConfirmCash}
          className="carz-btn-primary w-full rounded-xl py-3.5 px-4 flex items-center justify-center gap-2 cursor-pointer"
        >
          {submitting ? (
            <Loader2 className="w-5 h-5 animate-spin text-white" />
          ) : (
            <Banknote className="w-5 h-5 text-white shrink-0" />
          )}
          <BilingualLabel
            ar="الدفع كاش عند الاستلام"
            en="Confirm Cash Payment"
            size="sm"
            align="center"
            enClassName="text-white/80"
          />
        </button>
      )}

      {/* Option 2: InstaPay */}
      {selectedMethod === 'instapay' && (
        <div className="flex flex-col gap-3">
          <a
            id="open-instapay-link-btn"
            href={INSTAPAY_PAYMENT_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B0E14] py-3 px-4 flex items-center justify-center gap-2 font-black transition-colors"
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            <span className="inline-flex flex-col items-start text-start">
              <span className="text-[14px] font-black leading-tight">
                افتح إنستاباي للدفع
              </span>
              <span dir="ltr" className="text-[10.5px] font-bold opacity-80 leading-tight">
                Open InstaPay to Pay
              </span>
            </span>
          </a>
        </div>
      )}

      {/* Option 3: Vodafone Cash */}
      {selectedMethod === 'vodafone_cash' && (
        <div className="rounded-xl bg-[#0B0E14] border border-[#263042] p-3.5 flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-[11px] font-bold text-[#94A3B8]">
              رقم فودافون كاش • Vodafone Cash
            </span>
            <span className="ltr-num text-[18px] font-black text-white tracking-wider mt-0.5">
              {VODAFONE_CASH_NUMBER}
            </span>
          </div>

          <button
            id="copy-vodafone-btn"
            type="button"
            onClick={handleCopyVodafone}
            className={`shrink-0 rounded-xl border px-3 py-2 flex items-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
              copied
                ? 'bg-[#10B981]/15 border-[#10B981] text-[#10B981]'
                : 'bg-[#141923] border-[#263042] hover:border-[#38BDF8]/60 text-white'
            }`}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4 text-[#38BDF8]" />}
            <span>{copied ? 'تم النسخ' : 'نسخ الرقم'}</span>
          </button>
        </div>
      )}

      {/* Screenshot Upload + Submit Button (InstaPay & Vodafone Cash) */}
      {(selectedMethod === 'instapay' || selectedMethod === 'vodafone_cash') && (
        <div className="flex flex-col gap-3">
          <input
            ref={fileInputRef}
            id="payment-screenshot-input"
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            disabled={compressing}
            onClick={() => fileInputRef.current?.click()}
            className={`w-full rounded-xl border-2 border-dashed p-3.5 flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer ${
              screenshotDataUrl
                ? 'border-[#10B981]/60 bg-[#10221D]/60'
                : 'border-[#2D3B52] bg-[#0B0E14] hover:border-[#38BDF8]/60'
            }`}
          >
            {compressing ? (
              <Loader2 className="w-5 h-5 animate-spin text-[#38BDF8]" />
            ) : screenshotDataUrl ? (
              <img
                src={screenshotDataUrl}
                alt="Receipt preview"
                className="w-full max-h-40 object-contain rounded-lg"
              />
            ) : (
              <ImagePlus className="w-6 h-6 text-[#38BDF8]" />
            )}

            <BilingualLabel
              ar={
                screenshotDataUrl
                  ? 'تم إرفاق الإيصال — اضغط لتغيير الصورة'
                  : 'إرفاق صورة إيصال التحويل'
              }
              en={
                screenshotDataUrl
                  ? 'Receipt attached — tap to replace'
                  : 'Attach Transaction Screenshot'
              }
              size="xs"
              align="center"
              arClassName={screenshotDataUrl ? 'text-[#10B981]' : 'text-white'}
            />
          </button>

          <button
            id="submit-digital-payment-btn"
            type="button"
            disabled={!screenshotDataUrl || compressing || submitting}
            onClick={handleSubmitDigital}
            className="carz-btn-primary w-full rounded-xl py-3.5 px-4 flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-5 h-5 animate-spin text-white" />
            ) : (
              <Send className="w-4 h-4 text-white shrink-0" />
            )}
            <BilingualLabel
              ar="إرسال تأكيد الدفع"
              en="Submit Payment"
              size="sm"
              align="center"
              enClassName="text-white/80"
            />
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/40 px-3.5 py-2.5"
        >
          <BilingualLabel ar={error.ar} en={error.en} size="xs" arClassName="text-red-300" />
        </div>
      )}
    </section>
  );
}
