import { useState } from 'react';
import {
  CalendarPlus,
  Car,
  CheckCircle2,
  Clock,
  Droplets,
  Info,
  Loader2,
  MessageCircle,
  Phone,
  Sparkles,
  Ticket,
  XCircle,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import { LoungeCafeSection } from './LoungeCafeSection';
import { PickupPaymentCard } from './PickupPaymentCard';
import {
  CARZ_STORE,
  formatSlotDateBadge,
  getGuestCancellationState,
} from '../../lib/storeInfo';
import type { Booking, CafeMenuItem, CafeOrder } from '../../types';

interface StatusTabProps {
  activeBooking: Booking | null;
  availableCafeItems: CafeMenuItem[];
  bookingCafeOrders: CafeOrder[];
  customerId: string;
  loading: boolean;
  cancelling: boolean;
  onGoToReserve: () => void;
  onCancelBooking: (bookingId: string) => Promise<void>;
}

const PROGRESS_STEPS = [
  {
    key: 'waiting' as const,
    stepNum: 1,
    ar: 'في الدور',
    en: 'In Queue',
    descAr: 'لسه هتدخل المغسلة',
    descEn: 'Waiting to enter wash bay',
    icon: Clock,
  },
  {
    key: 'washing' as const,
    stepNum: 2,
    ar: 'بتتغسل دلوقتي',
    en: 'Washing Now',
    descAr: 'عربيتك جوه المغسلة',
    descEn: 'Your car is inside the wash bay',
    icon: Droplets,
  },
  {
    key: 'ready' as const,
    stepNum: 3,
    ar: 'عربيتك جاهزة!',
    en: 'Ready for Pickup',
    descAr: 'تقدر تيجي تستلمها دلوقتي',
    descEn: 'Come pick up your clean ride',
    icon: CheckCircle2,
  },
];

function getStepIndex(status: Booking['status']): number {
  if (status === 'ready') return 3;
  if (status === 'washing') return 2;
  return 1;
}

export function StatusTab({
  activeBooking,
  availableCafeItems,
  bookingCafeOrders,
  customerId,
  loading,
  cancelling,
  onGoToReserve,
  onCancelBooking,
}: StatusTabProps) {
  const [confirmCancel, setConfirmCancel] = useState(false);
  const currentStep = activeBooking ? getStepIndex(activeBooking.status) : 0;
  const cancelState = activeBooking
    ? getGuestCancellationState(
        activeBooking.status,
        activeBooking.slot_date,
        activeBooking.slot_time
      )
    : null;

  const cafeWashBillTotal = bookingCafeOrders
    .filter((o) => o.paymentOption === 'add_to_wash_bill')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="sr-only">تابع عربيتك — Live Wash Status</h1>
        <BilingualLabel ar="تابع عربيتك" en="Live Wash Status" size="lg" />
      </div>

      {loading ? (
        <div className="carz-card rounded-2xl p-10 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
        </div>
      ) : !activeBooking ? (
        /* Clean Empty State with CTA jumping to Tab 1 */
        <section className="carz-card rounded-2xl p-7 text-center flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#0B0E14] border border-[#263042] flex items-center justify-center">
            <Car className="w-8 h-8 text-[#38BDF8]" />
          </div>

          <div className="flex flex-col items-center gap-1">
            <BilingualLabel
              ar="مفيش غسلة شغالة دلوقتي"
              en="No Active Wash Right Now"
              size="md"
              align="center"
            />
            <p className="text-[13px] text-[#94A3B8] mt-1 max-w-[260px]">
              احجز دورك في ثواني وتابع عربيتك لحظة بلحظة من هنا
            </p>
          </div>

          <button
            id="empty-status-book-btn"
            type="button"
            onClick={onGoToReserve}
            className="carz-btn-primary w-full rounded-xl py-3.5 px-5 mt-1 flex items-center justify-center gap-2 cursor-pointer"
          >
            <CalendarPlus className="w-5 h-5 text-white" />
            <BilingualLabel
              ar="احجز غسلتك دلوقتي"
              en="Book a Wash Now"
              size="md"
              align="center"
              enClassName="text-white/80"
            />
          </button>
        </section>
      ) : (
        /* Active Booking Live Tracker */
        <div className="flex flex-col gap-4">
          {/* Ticket & Car Overview Card */}
          <section
            className={`rounded-2xl p-5 border flex flex-col gap-4 transition-all ${
              activeBooking.status === 'washing'
                ? 'bg-[#131C2B] border-[#38BDF8]/60 shadow-[0_0_28px_-12px_rgba(56,189,248,0.5)]'
                : activeBooking.status === 'ready'
                  ? 'bg-[#10221D] border-[#10B981]/60 shadow-[0_0_28px_-12px_rgba(16,185,129,0.45)]'
                  : 'carz-card border-amber-500/40'
            }`}
          >
            {/* Ticket Code + Car Info Badge */}
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                    activeBooking.status === 'washing'
                      ? 'bg-[#38BDF8]/15 border-[#38BDF8]/40 text-[#38BDF8]'
                      : activeBooking.status === 'ready'
                        ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                        : 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                  }`}
                >
                  <Ticket className="w-5 h-5" />
                </div>
                <div>
                  <span className="ltr-num text-[24px] font-black text-white block leading-none tracking-tight">
                    {activeBooking.ticket_code}
                  </span>
                  <span dir="ltr" className="text-[11px] font-medium text-[#94A3B8]/80">
                    Ticket Code
                  </span>
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B0E14] border border-[#263042] px-3 py-1.5 max-w-full">
                <Car className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <span className="text-[13px] font-bold text-white truncate">
                  {activeBooking.car_info || 'سيارتك'}
                </span>
              </div>
            </div>

            {/* Washing Now animated shimmer bar */}
            {activeBooking.status === 'washing' && (
              <div className="h-2 w-full rounded-full bg-[#0B0E14] overflow-hidden border border-[#263042]">
                <div className="h-full w-2/3 rounded-full wash-progress-bar" />
              </div>
            )}

            <div className="h-px bg-[#263042]/80" />

            {/* Service, Add-ons, Slot Time & Total */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-3">
                <BilingualLabel
                  ar={activeBooking.service_name_ar}
                  en={activeBooking.service_name_en}
                  size="md"
                />
                <div className="text-end shrink-0">
                  <span className="ltr-num text-[17px] font-black text-white block leading-tight">
                    {activeBooking.total_price + cafeWashBillTotal} EGP
                  </span>
                  {cafeWashBillTotal > 0 && (
                    <span className="ltr-num text-[10.5px] font-bold text-amber-300 block">
                      +{cafeWashBillTotal} كافيه
                    </span>
                  )}
                </div>
              </div>

              {activeBooking.addons.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {activeBooking.addons.map((addon) => (
                    <span
                      key={addon.id}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0B0E14] border border-[#263042] px-2.5 py-1 text-[12px] font-semibold text-[#38BDF8]"
                    >
                      <Sparkles className="w-3 h-3" />
                      {addon.name_ar}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B0E14] border border-[#263042] px-2.5 py-1">
                  <Clock className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span className="text-[12px] font-bold text-[#94A3B8]">المعاد:</span>
                  {activeBooking.slot_date && activeBooking.slot_time !== 'Walk-in Now' && (
                    <span className="text-[12px] font-bold text-[#38BDF8]">
                      {formatSlotDateBadge(activeBooking.slot_date)} •
                    </span>
                  )}
                  <span className="ltr-num text-[12px] font-extrabold text-white">
                    {activeBooking.slot_time === 'Walk-in Now'
                      ? 'Walk-in Now'
                      : activeBooking.slot_time}
                  </span>
                </span>

                {activeBooking.used_free_wash && (
                  <span className="rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/40 px-2.5 py-1 text-[11px] font-bold text-[#38BDF8]">
                    غسلة مجانية • Free Wash
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* 3-Option Pickup Payment Flow (activates when vehicle is Ready for Pickup) */}
          {activeBooking.status === 'ready' && (
            <PickupPaymentCard
              booking={activeBooking}
              cafeWashBillTotal={cafeWashBillTotal}
            />
          )}

          {/* Bold 3-Step Live Progress Tracker */}
          <section className="carz-card rounded-2xl p-5 flex flex-col gap-4">
            <BilingualLabel ar="مراحل الغسيل لايف" en="Live Progress" size="md" />

            <ol className="flex flex-col gap-0">
              {PROGRESS_STEPS.map((step, index) => {
                const Icon = step.icon;
                const isActive = currentStep === step.stepNum;
                const isPassed = currentStep > step.stepNum;
                const isLast = index === PROGRESS_STEPS.length - 1;

                // Distinct color scheme per step: 1 = Amber, 2 = Electric Cyan (#38BDF8), 3 = Emerald (#10B981)
                let circleStyle = 'bg-[#0B0E14] border-[#263042] text-[#94A3B8]/50';
                let cardHighlight = 'border-transparent bg-transparent opacity-55';
                let titleColor = 'text-[#94A3B8]';

                if (step.stepNum === 1 && (isActive || isPassed)) {
                  circleStyle = isActive
                    ? 'bg-amber-500/20 border-amber-400 text-amber-400 shadow-[0_0_16px_-2px_rgba(245,158,11,0.65)]'
                    : 'bg-amber-500 border-amber-500 text-[#0B0E14]';
                  cardHighlight = isActive
                    ? 'border-amber-500/45 bg-amber-500/10 opacity-100'
                    : 'border-transparent bg-transparent opacity-80';
                  titleColor = isActive ? 'text-amber-400' : 'text-white';
                } else if (step.stepNum === 2 && (isActive || isPassed)) {
                  circleStyle = isActive
                    ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#38BDF8] shadow-[0_0_18px_-2px_rgba(56,189,248,0.8)]'
                    : 'bg-[#38BDF8] border-[#38BDF8] text-[#0B0E14]';
                  cardHighlight = isActive
                    ? 'border-[#38BDF8]/55 bg-[#38BDF8]/12 opacity-100'
                    : 'border-transparent bg-transparent opacity-85';
                  titleColor = isActive ? 'text-[#38BDF8]' : 'text-white';
                } else if (step.stepNum === 3 && isActive) {
                  circleStyle =
                    'bg-[#10B981]/20 border-[#10B981] text-[#10B981] shadow-[0_0_18px_-2px_rgba(16,185,129,0.75)]';
                  cardHighlight = 'border-[#10B981]/55 bg-[#10B981]/12 opacity-100';
                  titleColor = 'text-[#10B981]';
                }

                return (
                  <li key={step.key} className="flex items-stretch gap-3.5">
                    {/* Timeline Column */}
                    <div className="flex flex-col items-center">
                      <div
                        className={`relative w-10 h-10 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${circleStyle}`}
                      >
                        {isActive && step.stepNum === 2 && (
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#38BDF8]/40" />
                        )}
                        <Icon className="w-5 h-5 relative z-10" />
                      </div>
                      {!isLast && (
                        <div
                          className={`w-0.5 flex-1 my-1 rounded-full min-h-[22px] transition-colors ${
                            isPassed
                              ? step.stepNum === 1
                                ? 'bg-amber-400/70'
                                : 'bg-[#38BDF8]'
                              : 'bg-[#263042]'
                          }`}
                        />
                      )}
                    </div>

                    {/* Step Content */}
                    <div
                      className={`flex-1 rounded-xl border px-3.5 py-2.5 mb-2.5 transition-all ${cardHighlight}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <BilingualLabel
                          ar={step.ar}
                          en={step.en}
                          size="md"
                          arClassName={titleColor}
                        />
                        {isActive && (
                          <span
                            dir="ltr"
                            className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                              step.stepNum === 2
                                ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                                : step.stepNum === 3
                                  ? 'bg-[#10B981]/20 text-[#10B981]'
                                  : 'bg-amber-500/20 text-amber-400'
                            }`}
                          >
                            LIVE
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] font-semibold text-white/90 mt-1">
                        {step.descAr}
                      </p>
                      <p dir="ltr" className="text-[11px] text-[#94A3B8]/70">
                        {step.descEn}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Warm Cafe Lounge Upsell & Live Drink Order Status */}
          <LoungeCafeSection
            activeBooking={activeBooking}
            availableMenuItems={availableCafeItems}
            bookingCafeOrders={bookingCafeOrders}
            customerId={customerId}
          />

          {/* Guest Booking Cancellation (Allowed only >= 2 hours before scheduled slot) */}
          {cancelState && activeBooking.status === 'waiting' && (
            <section className="carz-card rounded-2xl p-4 flex flex-col gap-3">
              {cancelState.canCancel ? (
                confirmCancel ? (
                  <div className="flex flex-col gap-3">
                    <BilingualLabel
                      ar="متأكد إنك عايز تلغي الحجز ده؟"
                      en="Are you sure you want to cancel this booking?"
                      size="sm"
                      arClassName="text-red-300"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        id="confirm-cancel-booking-btn"
                        type="button"
                        disabled={cancelling}
                        onClick={async () => {
                          await onCancelBooking(activeBooking.id);
                          setConfirmCancel(false);
                        }}
                        className="carz-btn-primary rounded-xl py-2.5 px-3 flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {cancelling ? (
                          <Loader2 className="w-4 h-4 animate-spin text-white" />
                        ) : (
                          <XCircle className="w-4 h-4 text-white" />
                        )}
                        <BilingualLabel
                          ar="أيوه، إلغاء"
                          en="Yes, Cancel"
                          size="xs"
                          align="center"
                          enClassName="text-white/80"
                        />
                      </button>

                      <button
                        type="button"
                        disabled={cancelling}
                        onClick={() => setConfirmCancel(false)}
                        className="rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#94A3B8]/50 py-2.5 px-3 flex items-center justify-center cursor-pointer"
                      >
                        <BilingualLabel ar="تراجع" en="Keep Booking" size="xs" align="center" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    id="guest-cancel-booking-btn"
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    className="w-full rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/40 hover:bg-[#DC2626]/20 py-3 px-4 flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                    <BilingualLabel
                      ar="إلغاء الحجز"
                      en="Cancel Booking (Free up to 2h before)"
                      size="sm"
                      align="center"
                      arClassName="text-red-400"
                      enClassName="text-red-300/75"
                    />
                  </button>
                )
              ) : (
                <div className="flex items-start gap-2.5 text-[#94A3B8]">
                  <Info className="w-4 h-4 text-amber-400 shrink-0 mt-1" />
                  <BilingualLabel
                    ar="الإلغاء متاح قبل المعاد بساعتين على الأقل"
                    en="Cancellation is only available at least 2 hours before your slot"
                    size="xs"
                    arClassName="text-[#CBD5E1]"
                  />
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Bottom Action Buttons: Call & WhatsApp Carz */}
      <section className="carz-card rounded-2xl p-4 flex flex-col gap-3">
        <BilingualLabel ar="كلم المغسلة" en="Call or WhatsApp Carz" size="md" />

        <div className="grid grid-cols-2 gap-2.5">
          <a
            id="status-call-carz-btn"
            href={CARZ_STORE.phoneHref}
            className="rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#38BDF8]/60 py-3 px-3 flex items-center justify-center gap-2 transition-colors"
          >
            <Phone className="w-4 h-4 text-[#38BDF8] shrink-0" />
            <span className="inline-flex flex-col items-start">
              <span className="text-[14px] font-bold text-white leading-tight">اتصال</span>
              <span className="ltr-num text-[11px] font-medium text-[#94A3B8]/80 leading-tight">
                {CARZ_STORE.phoneDisplay}
              </span>
            </span>
          </a>

          <a
            id="status-whatsapp-carz-btn"
            href={CARZ_STORE.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-[#10B981]/12 border border-[#10B981]/40 hover:bg-[#10B981]/20 py-3 px-3 flex items-center justify-center gap-2 transition-colors"
          >
            <MessageCircle className="w-4 h-4 text-[#10B981] shrink-0" />
            <BilingualLabel
              ar="واتساب"
              en="WhatsApp"
              size="xs"
              arClassName="text-[#10B981]"
              enClassName="text-[#10B981]/75"
            />
          </a>
        </div>
      </section>
    </div>
  );
}
