import {
  Ban,
  CalendarDays,
  Check,
  Clock,
  Gift,
  Loader2,
  Plus,
  Sparkles,
  Tag,
  X,
  Zap,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import { makeSlotKey } from '../../hooks/useBookings';
import {
  getSlotBlockReason,
  isSlotBlocked,
  isSlotPassedInCairo,
  WALK_IN_SLOT,
  type BookingDayOption,
  type TimeSlotOption,
  type WalkInAvailability,
} from '../../lib/storeInfo';
import type {
  BilingualMessage,
  BlockedDaySlots,
  Discount,
  WashService,
} from '../../types';

interface ReserveTabProps {
  queueCount: number;
  estimatedMins: number;
  mainServices: WashService[];
  addonServices: WashService[];
  servicesLoading: boolean;
  selectedMain: WashService | null;
  onSelectMain: (id: string) => void;
  selectedAddonIds: string[];
  onToggleAddon: (id: string) => void;
  freeWashes: number;
  useFreeWash: boolean;
  onToggleFreeWash: () => void;
  bookingDays: BookingDayOption[];
  todayDate: string;
  tomorrowDate: string;
  nowMs: number;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  selectedSlot: string;
  onSelectSlot: (slot: string) => void;
  walkInAvailability: WalkInAvailability;
  onSelectBookingMode: (mode: 'walk_in' | 'scheduled') => void;
  slotCounts: Record<string, number>;
  hourlySlots: TimeSlotOption[];
  activeBaysCount: number;
  blockedDaysMap: Record<string, BlockedDaySlots>;
  promoInput: string;
  onPromoInputChange: (val: string) => void;
  appliedDiscount: Discount | null;
  discountAmount: number;
  promoLoading: boolean;
  promoError: BilingualMessage | null;
  onApplyPromo: () => void;
  onRemovePromo: () => void;
  error: BilingualMessage | null;
}

export function ReserveTab({
  queueCount,
  estimatedMins,
  mainServices,
  addonServices,
  servicesLoading,
  selectedMain,
  onSelectMain,
  selectedAddonIds,
  onToggleAddon,
  freeWashes,
  useFreeWash,
  onToggleFreeWash,
  bookingDays,
  todayDate,
  tomorrowDate,
  nowMs,
  selectedDate,
  onSelectDate,
  selectedSlot,
  onSelectSlot,
  walkInAvailability,
  onSelectBookingMode,
  slotCounts,
  hourlySlots,
  activeBaysCount,
  blockedDaysMap,
  promoInput,
  onPromoInputChange,
  appliedDiscount,
  discountAmount,
  promoLoading,
  promoError,
  onApplyPromo,
  onRemovePromo,
  error,
}: ReserveTabProps) {
  const activeDay = bookingDays.find((d) => d.dateKey === selectedDate);
  const isTodaySelected = selectedDate === todayDate;
  const selectedDayBlocked = blockedDaysMap[selectedDate];
  const isFullDayBlocked = Boolean(selectedDayBlocked?.isFullDayBlocked);

  const isWalkInMode =
    selectedSlot === WALK_IN_SLOT.value && walkInAvailability.available;

  // Completely hide already-passed hourly slots when viewing Today in Africa/Cairo
  const upcomingHourlySlots = isTodaySelected
    ? hourlySlots.filter((s) => !isSlotPassedInCairo(selectedDate, s.value, new Date(nowMs)))
    : hourlySlots;

  const noRemainingSlotsToday = isTodaySelected && upcomingHourlySlots.length === 0;
  const visibleSlots = upcomingHourlySlots;

  return (
    <div className="flex flex-col gap-5">
      {/* Page Title */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="sr-only">احجز غسلتك — Book a Wash</h1>
        <BilingualLabel ar="احجز غسلتك" en="Book a Wash" size="lg" />
      </div>

      {/* Free Wash Toggle Banner (shown only when free_washes > 0) */}
      {freeWashes > 0 && (
        <button
          id="toggle-free-wash-btn"
          type="button"
          onClick={onToggleFreeWash}
          aria-pressed={useFreeWash}
          className={`w-full rounded-2xl p-3.5 border flex items-center justify-between gap-3 transition-all cursor-pointer ${
            useFreeWash
              ? 'bg-[#38BDF8]/18 border-[#38BDF8] shadow-[0_0_24px_-10px_rgba(56,189,248,0.6)]'
              : 'bg-[#141C2A] border-[#38BDF8]/45 hover:border-[#38BDF8]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#38BDF8]/20 text-[#38BDF8] flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div className="flex flex-col items-start min-w-0">
              <BilingualLabel
                ar="استخدم غسلتك المجانية!"
                en={`Use 1 Free Wash (${freeWashes} ready)`}
                size="sm"
                arClassName="text-[#38BDF8]"
              />
            </div>
          </div>

          <span
            className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
              useFreeWash ? 'bg-[#38BDF8] justify-start' : 'bg-[#263042] justify-end'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
          </span>
        </button>
      )}

      {/* Main Services (Single-Select Cards) */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <BilingualLabel ar="اختار الغسلة الأساسية" en="Main Services" size="md" />
          <span dir="ltr" className="text-[11px] font-medium text-[#94A3B8]/70">
            Select 1
          </span>
        </div>

        {servicesLoading ? (
          <div className="carz-card rounded-2xl p-6 flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#38BDF8]" />
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {mainServices.map((service) => {
              const isSelected = selectedMain?.id === service.id;
              const effectivePrice = useFreeWash && isSelected ? 0 : service.price_egp;

              return (
                <button
                  key={service.id}
                  id={`service-main-${service.id}`}
                  type="button"
                  onClick={() => onSelectMain(service.id)}
                  aria-pressed={isSelected}
                  className={`w-full rounded-2xl p-4 border text-start transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-[#192130] border-[#DC2626] shadow-[0_0_0_1px_rgba(220,38,38,0.4)]'
                      : 'carz-card hover:border-[#36455E]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                        isSelected ? 'border-[#DC2626]' : 'border-[#3B4A66]'
                      }`}
                    >
                      {isSelected && <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />}
                    </span>

                    <div className="flex flex-col min-w-0">
                      <BilingualLabel ar={service.name_ar} en={service.name_en} size="md" />
                      <span className="ltr-num inline-flex items-center gap-1 text-[11px] text-[#94A3B8]/75 mt-1">
                        <Clock className="w-3 h-3 text-[#38BDF8]" />
                        {service.duration_mins} min
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end shrink-0">
                    {useFreeWash && isSelected ? (
                      <>
                        <span className="ltr-num text-[17px] font-black text-[#38BDF8]">
                          0 EGP
                        </span>
                        <span className="ltr-num text-[11px] line-through text-[#94A3B8]/60">
                          {service.price_egp} EGP
                        </span>
                      </>
                    ) : (
                      <span className="ltr-num text-[17px] font-extrabold text-white">
                        {effectivePrice} EGP
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Add-ons (Multi-Select Toggle Pills) */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <BilingualLabel ar="إضافات اختيارية" en="Add-ons" size="md" />
          <span dir="ltr" className="ltr-num text-[11px] font-medium text-[#38BDF8]">
            {selectedAddonIds.length > 0 ? `${selectedAddonIds.length} Selected` : 'Optional'}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {addonServices.map((addon) => {
            const isSelected = selectedAddonIds.includes(addon.id);
            return (
              <button
                key={addon.id}
                id={`service-addon-${addon.id}`}
                type="button"
                onClick={() => onToggleAddon(addon.id)}
                aria-pressed={isSelected}
                className={`rounded-2xl px-3.5 py-2.5 border transition-all flex items-center gap-2.5 cursor-pointer ${
                  isSelected
                    ? 'bg-[#38BDF8]/15 border-[#38BDF8] shadow-[0_4px_14px_-6px_rgba(56,189,248,0.5)]'
                    : 'bg-[#141923] border-[#263042] hover:border-[#36455E]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? 'bg-[#38BDF8] text-[#0B0E14]'
                      : 'bg-[#0B0E14] border border-[#263042] text-[#94A3B8]'
                  }`}
                >
                  {isSelected ? (
                    <Check className="w-3 h-3 stroke-[3]" />
                  ) : (
                    <Plus className="w-3 h-3" />
                  )}
                </span>

                <BilingualLabel
                  ar={addon.name_ar}
                  en={addon.name_en}
                  size="xs"
                  arClassName={isSelected ? 'text-white' : 'text-[#E2E8F0]'}
                />

                <span
                  className={`ltr-num text-[12px] font-extrabold rounded-lg px-2 py-0.5 ${
                    isSelected
                      ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                      : 'bg-[#0B0E14] text-[#94A3B8]'
                  }`}
                >
                  +{addon.price_egp} EGP
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Booking Mode Selector (Walk-in vs Scheduled) + Day/Slot Picker */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#38BDF8] shrink-0" />
            <BilingualLabel ar="طريقة الحجز والمعاد" en="Booking Mode & Time" size="md" />
          </div>
          <span className="ltr-num text-[11px] font-semibold text-[#38BDF8]">
            {isWalkInMode
              ? 'النهاردة • Walk-in Now'
              : isFullDayBlocked
                ? `${activeDay?.ar ?? selectedDate} • مغلق`
                : noRemainingSlotsToday
                  ? `${activeDay?.ar ?? selectedDate} • انتهى اليوم`
                  : `${activeDay?.ar ?? selectedDate} • ${selectedSlot || '—'}`}
          </span>
        </div>

        {/* 2-Tile Booking Mode Toggle: Walk-in vs Scheduled Booking */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            id="booking-mode-walkin"
            type="button"
            disabled={!walkInAvailability.available}
            onClick={() => onSelectBookingMode('walk_in')}
            aria-pressed={isWalkInMode}
            className={`relative rounded-2xl p-3 border transition-all flex items-center gap-2.5 text-start ${
              !walkInAvailability.available
                ? 'bg-[#0E121A] border-[#263042]/70 opacity-60 cursor-not-allowed'
                : isWalkInMode
                  ? 'bg-[#38BDF8]/15 border-[#38BDF8] shadow-[0_0_0_1px_rgba(56,189,248,0.45),0_8px_20px_-10px_rgba(56,189,248,0.55)] cursor-pointer'
                  : 'bg-[#141923] border-[#263042] hover:border-[#38BDF8]/55 cursor-pointer'
            }`}
          >
            {!walkInAvailability.available && (
              <span
                id="walkin-closed-badge"
                className="absolute -top-2 end-2.5 rounded-full bg-[#2B1217] border border-[#DC2626]/60 px-2 py-0.5 text-[9.5px] font-black text-red-300 leading-none whitespace-nowrap"
              >
                مغلق • Closed
              </span>
            )}
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                !walkInAvailability.available
                  ? 'bg-[#141923] border-[#263042] text-[#64748B]'
                  : isWalkInMode
                    ? 'bg-[#38BDF8] border-[#38BDF8] text-[#0B0E14]'
                    : 'bg-[#38BDF8]/12 border-[#38BDF8]/35 text-[#38BDF8]'
              }`}
            >
              <Zap className="w-4 h-4 fill-current" />
            </div>
            <div className="flex flex-col min-w-0">
              <span
                className={`text-[13.5px] font-extrabold leading-tight truncate ${
                  !walkInAvailability.available
                    ? 'text-[#94A3B8]'
                    : isWalkInMode
                      ? 'text-[#38BDF8]'
                      : 'text-white'
                }`}
              >
                حضور مباشر
              </span>
              <span
                dir="ltr"
                className={`text-[10.5px] font-semibold leading-tight mt-0.5 truncate ${
                  !walkInAvailability.available
                    ? 'text-[#64748B]'
                    : isWalkInMode
                      ? 'text-white/85'
                      : 'text-[#94A3B8]/75'
                }`}
              >
                Walk-in
              </span>
            </div>
          </button>

          <button
            id="booking-mode-scheduled"
            type="button"
            onClick={() => onSelectBookingMode('scheduled')}
            aria-pressed={!isWalkInMode}
            className={`relative rounded-2xl p-3 border transition-all flex items-center gap-2.5 text-start cursor-pointer ${
              !isWalkInMode
                ? 'bg-[#DC2626]/15 border-[#DC2626] shadow-[0_0_0_1px_rgba(220,38,38,0.45),0_8px_20px_-10px_rgba(220,38,38,0.5)]'
                : 'bg-[#141923] border-[#263042] hover:border-[#DC2626]/55'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                !isWalkInMode
                  ? 'bg-[#DC2626] border-[#DC2626] text-white'
                  : 'bg-[#DC2626]/12 border-[#DC2626]/35 text-[#F87171]'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
            </div>
            <div className="flex flex-col min-w-0">
              <span
                className={`text-[13.5px] font-extrabold leading-tight truncate ${
                  !isWalkInMode ? 'text-white' : 'text-white'
                }`}
              >
                حجز موعد
              </span>
              <span
                dir="ltr"
                className={`text-[10.5px] font-semibold leading-tight mt-0.5 truncate ${
                  !isWalkInMode ? 'text-red-200/90' : 'text-[#94A3B8]/75'
                }`}
              >
                Scheduled Booking
              </span>
            </div>
          </button>
        </div>

        {/* Clean Bilingual Walk-in Closed / Unavailable Banner */}
        {!walkInAvailability.available && (
          <div
            id="walkin-closed-banner"
            role="status"
            className="rounded-2xl bg-[#221518] border border-amber-500/45 px-3.5 py-3 flex items-start gap-2.5"
          >
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
              <Clock className="w-4 h-4" />
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              {walkInAvailability.reason === 'outside_hours' ? (
                <>
                  <span className="text-[12.5px] font-bold text-amber-100 leading-snug">
                    المغسلة مغلقة حالياً — الحضور المباشر (Walk-in) متاح فقط خلال ساعات العمل (
                    {walkInAvailability.openLabelAr} – {walkInAvailability.closeLabelAr}). يمكنك حجز
                    موعد قادم الآن!
                  </span>
                  <span
                    dir="ltr"
                    className="text-[11px] font-medium text-amber-200/75 leading-snug text-start"
                  >
                    Closed Now — Walk-in is only available during working hours (
                    {walkInAvailability.openLabel} – {walkInAvailability.closeLabel}). You can still
                    book an upcoming slot!
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[12.5px] font-bold text-amber-100 leading-snug">
                    الحضور المباشر غير متاح حالياً، يرجى حجز موعد قادم.
                  </span>
                  <span
                    dir="ltr"
                    className="text-[11px] font-medium text-amber-200/75 leading-snug text-start"
                  >
                    Walk-in is temporarily unavailable right now. Please book an upcoming time slot.
                  </span>
                </>
              )}
            </div>
          </div>
        )}

        {isWalkInMode ? (
          /* Live In-Progress Queue Pill — shown in Walk-in Now mode */
          <div
            id="live-queue-pill"
            className="rounded-2xl bg-[#38BDF8]/10 border border-[#38BDF8]/40 px-4 py-3 flex items-center gap-3 shadow-[0_6px_22px_-12px_rgba(56,189,248,0.45)]"
          >
            <div className="w-9 h-9 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/35 flex items-center justify-center shrink-0">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#38BDF8] opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#38BDF8]" />
              </span>
            </div>

            <div className="flex flex-col min-w-0">
              {queueCount > 0 ? (
                <>
                  <span className="text-[14px] font-bold text-white leading-snug">
                    شغالين دلوقتي على{' '}
                    <span className="ltr-num text-[#38BDF8] font-extrabold">{queueCount}</span>{' '}
                    {queueCount === 1 ? 'عربية' : 'عربيات'} • حوالي{' '}
                    <span className="ltr-num text-[#38BDF8] font-extrabold">{estimatedMins}</span>{' '}
                    دقيقة
                  </span>
                  <span
                    dir="ltr"
                    className="text-[11px] font-medium text-[#94A3B8]/80 leading-tight"
                  >
                    In Progress Now: {queueCount} {queueCount === 1 ? 'car' : 'cars'} • ~
                    {estimatedMins} min
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[14px] font-bold text-white leading-snug">
                    مفيش عربيات بتتغسل دلوقتي • تقدر تدخل فوراً
                  </span>
                  <span
                    dir="ltr"
                    className="text-[11px] font-medium text-[#38BDF8]/85 leading-tight"
                  >
                    In Progress Now: 0 cars • Enter immediately
                  </span>
                </>
              )}
            </div>
          </div>
        ) : (
          /* Scheduled Booking Mode — 24/7 Day & Upcoming Hourly Slots Picker */
          <>
            {/* 3-Day Quick Selector: Today, Tomorrow, Day After */}
            <div className="grid grid-cols-3 gap-2">
              {bookingDays.map((day) => {
                const isSelected = day.dateKey === selectedDate;
                const isDayClosed = Boolean(blockedDaysMap[day.dateKey]?.isFullDayBlocked);
                return (
                  <button
                    key={day.dateKey}
                    id={`day-${day.dateKey}`}
                    type="button"
                    onClick={() => onSelectDate(day.dateKey)}
                    aria-pressed={isSelected}
                    className={`relative rounded-xl py-2.5 px-2 border transition-all flex flex-col items-center justify-center text-center cursor-pointer ${
                      isDayClosed
                        ? isSelected
                          ? 'bg-[#251318] border-[#DC2626] shadow-[0_0_0_1px_rgba(220,38,38,0.4)]'
                          : 'bg-[#191216] border-[#DC2626]/40 hover:border-[#DC2626]/70'
                        : isSelected
                          ? 'bg-[#192130] border-[#38BDF8] shadow-[0_0_0_1px_rgba(56,189,248,0.35)]'
                          : 'bg-[#141923] border-[#263042] hover:border-[#36455E]'
                    }`}
                  >
                    <span
                      className={`text-[14px] font-extrabold leading-tight ${
                        isDayClosed
                          ? 'text-red-300'
                          : isSelected
                            ? 'text-[#38BDF8]'
                            : 'text-white'
                      }`}
                    >
                      {day.ar}
                    </span>
                    <span
                      dir="ltr"
                      className={`text-[10px] font-medium leading-tight mt-0.5 ${
                        isDayClosed
                          ? 'text-red-200/70'
                          : isSelected
                            ? 'text-white/80'
                            : 'text-[#94A3B8]/70'
                      }`}
                    >
                      {day.en}
                    </span>
                    {isDayClosed && (
                      <span className="mt-1 rounded-full bg-[#DC2626]/25 border border-[#DC2626]/45 px-1.5 py-0.5 text-[9px] font-black text-red-300 leading-none">
                        مغلق • Closed
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Native Date Picker strictly blocking past dates in Africa/Cairo */}
            <label className="flex items-center justify-between gap-3 rounded-xl bg-[#141923] border border-[#263042] px-3 py-2">
              <span className="text-[12px] font-bold text-[#94A3B8] shrink-0">
                أو اختر تاريخ • Or pick date
              </span>
              <input
                id="booking-date-picker"
                type="date"
                dir="ltr"
                min={todayDate}
                value={selectedDate}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  if (nextDate && nextDate >= todayDate) {
                    onSelectDate(nextDate);
                  }
                }}
                className="bg-transparent text-white text-[16px] font-bold ltr-num focus:outline-none cursor-pointer"
              />
            </label>

            {isFullDayBlocked ? (
              <div
                id="day-closed-banner"
                role="alert"
                className="rounded-2xl bg-[#221216] border border-[#DC2626]/55 p-4 flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-[#DC2626]/20 border border-[#DC2626]/40 text-red-400 flex items-center justify-center shrink-0">
                  <Ban className="w-5 h-5" />
                </div>
                <BilingualLabel
                  ar="الحجز غير متاح في هذا اليوم"
                  en="Closed / Fully Unavailable on this date"
                  size="sm"
                  arClassName="text-red-200"
                  enClassName="text-red-200/75"
                />
              </div>
            ) : noRemainingSlotsToday ? (
              <div
                id="no-remaining-slots-today"
                role="status"
                className="rounded-2xl bg-[#141C2A] border border-[#38BDF8]/35 p-5 flex flex-col items-center text-center gap-3"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#38BDF8]/15 border border-[#38BDF8]/35 text-[#38BDF8] flex items-center justify-center">
                  <Clock className="w-5 h-5" />
                </div>
                <BilingualLabel
                  ar="لا توجد مواعيد متبقية متاحة لليوم."
                  en="No remaining slots available for today."
                  size="sm"
                  align="center"
                />
                <button
                  id="switch-to-tomorrow-btn"
                  type="button"
                  onClick={() => onSelectDate(tomorrowDate)}
                  className="rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B0E14] px-5 py-2.5 text-[13.5px] font-black transition-colors cursor-pointer"
                >
                  الحجز ليوم غداً • Switch to Tomorrow
                </button>
              </div>
            ) : (
              /* Horizontal 1-Hour Time Slots with Live Dynamic Bay Capacity */
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar slot-scroll-strip pb-1 -mx-4 px-4">
                {visibleSlots.map((slot) => {
                  const isBlocked = isSlotBlocked(slot.value, selectedDayBlocked?.blockedHours);
                  const blockReason = isBlocked
                    ? getSlotBlockReason(slot.value, selectedDayBlocked?.reasons)
                    : '';
                  const bookedCount = slotCounts[makeSlotKey(selectedDate, slot.value)] ?? 0;
                  const spotsLeft = Math.max(0, activeBaysCount - bookedCount);
                  const isFull = !isBlocked && (activeBaysCount === 0 || spotsLeft === 0);
                  const isUnavailable = isBlocked || isFull;
                  const isSelected = selectedSlot === slot.value && !isUnavailable;

                  return (
                    <button
                      key={slot.value}
                      id={`slot-${slot.value.replace(/\s+/g, '-').toLowerCase()}`}
                      type="button"
                      disabled={isUnavailable}
                      onClick={() => onSelectSlot(slot.value)}
                      aria-pressed={isSelected}
                      className={`shrink-0 rounded-xl px-3.5 py-2.5 border transition-all flex items-center gap-2 ${
                        isUnavailable
                          ? 'bg-[#0E121A] border-[#1F293B] text-[#64748B] opacity-60 cursor-not-allowed'
                          : isSelected
                            ? 'bg-[#DC2626] border-[#DC2626] text-white shadow-[0_6px_18px_-6px_rgba(220,38,38,0.5)] cursor-pointer'
                            : 'bg-[#141923] border-[#263042] text-white hover:border-[#36455E] cursor-pointer'
                      }`}
                    >
                      <span className="inline-flex flex-col items-start text-start">
                        <span
                          className={`text-[14px] font-extrabold leading-tight ltr-num ${
                            isUnavailable
                              ? 'text-[#64748B] line-through'
                              : 'text-white'
                          }`}
                        >
                          {slot.ar}
                        </span>

                        {isBlocked ? (
                          <span className="text-[10px] font-bold text-red-400/90 leading-tight mt-0.5 max-w-[110px] truncate">
                            {blockReason ? `غير متاح • ${blockReason}` : 'غير متاح • Unavailable'}
                          </span>
                        ) : isFull ? (
                          <span className="text-[10px] font-bold text-red-400/90 leading-tight mt-0.5">
                            ممتلئ • Full
                          </span>
                        ) : (
                          <span
                            className={`text-[10px] font-bold leading-tight mt-0.5 ${
                              isSelected
                                ? 'text-white/90'
                                : spotsLeft === 1
                                  ? 'text-amber-400'
                                  : 'text-[#38BDF8]'
                            }`}
                          >
                            <span className="ltr-num">
                              {spotsLeft}/{activeBaysCount}
                            </span>{' '}
                            متاح
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>

      {/* Compact Promo Code Input ("عندك كود خصم؟ / Promo Code") */}
      <section className="carz-card rounded-2xl p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <Tag className="w-4 h-4 text-[#38BDF8] shrink-0" />
          <BilingualLabel ar="عندك كود خصم؟" en="Promo Code" size="sm" />
        </div>

        {appliedDiscount ? (
          <div className="rounded-xl bg-[#10B981]/12 border border-[#10B981]/45 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="ltr-num text-[14px] font-black text-white tracking-wider">
                {appliedDiscount.code}
              </span>
              <span className="ltr-num rounded-md bg-[#10B981]/20 px-2 py-0.5 text-[12px] font-extrabold text-[#10B981]">
                -{discountAmount} EGP
              </span>
            </div>

            <button
              id="remove-promo-btn"
              type="button"
              onClick={onRemovePromo}
              aria-label="Remove promo code"
              className="w-7 h-7 rounded-lg bg-[#0B0E14] border border-[#263042] text-[#94A3B8] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <input
              id="promo-code-input"
              type="text"
              dir="ltr"
              value={promoInput}
              onChange={(e) => onPromoInputChange(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onApplyPromo();
                }
              }}
              placeholder="CARZ20"
              className="carz-input flex-1 min-w-0 rounded-xl px-3.5 py-2.5 text-[16px] font-bold uppercase tracking-wider text-left"
            />
            <button
              id="apply-promo-btn"
              type="button"
              disabled={promoLoading || !promoInput.trim()}
              onClick={onApplyPromo}
              className="shrink-0 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] disabled:opacity-45 text-[#0B0E14] px-4 py-2.5 font-extrabold text-[14px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {promoLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <span>تطبيق</span>
              )}
            </button>
          </div>
        )}

        {promoError && (
          <BilingualLabel
            ar={promoError.ar}
            en={promoError.en}
            size="xs"
            arClassName="text-red-300"
            enClassName="text-red-200/75"
          />
        )}
      </section>

      {/* Inline Error Feedback if booking fails */}
      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/40 px-4 py-3"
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
  );
}

interface ConfirmBookingBarProps {
  totalPrice: number;
  disabled: boolean;
  submitting: boolean;
  onConfirm: () => void;
}

export function ConfirmBookingBar({
  totalPrice,
  disabled,
  submitting,
  onConfirm,
}: ConfirmBookingBarProps) {
  return (
    <button
      id="confirm-booking-btn"
      type="button"
      disabled={disabled || submitting}
      onClick={onConfirm}
      className="carz-btn-primary w-full rounded-2xl py-3.5 px-5 flex items-center justify-center gap-2.5 cursor-pointer"
    >
      {submitting ? (
        <Loader2 className="w-5 h-5 animate-spin text-white" />
      ) : (
        <Sparkles className="w-5 h-5 text-white shrink-0" />
      )}
      <span className="inline-flex flex-col items-center text-center">
        <span className="text-[16px] font-extrabold text-white leading-snug">
          أكد الحجز • <span className="ltr-num">{totalPrice} EGP</span>
        </span>
        <span dir="ltr" className="text-[11px] font-medium text-white/80 leading-tight">
          Confirm Booking
        </span>
      </span>
    </button>
  );
}
