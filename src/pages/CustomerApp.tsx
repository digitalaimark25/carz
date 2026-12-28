import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { CustomerShell, type CustomerTab } from '../components/CustomerShell';
import {
  BookingConfirmationModal,
  type ConfirmedBookingSummary,
} from '../components/customer/BookingConfirmationModal';
import { CafeCartBar, CustomerCafeTab } from '../components/customer/CustomerCafeTab';
import { LoyaltyTab } from '../components/customer/LoyaltyTab';
import { ConfirmBookingBar, ReserveTab } from '../components/customer/ReserveTab';
import { StatusTab } from '../components/customer/StatusTab';
import { WashRatingModal } from '../components/customer/WashRatingModal';
import { useAuth } from '../context/useAuth';
import {
  cancelBooking,
  createBooking,
  makeSlotKey,
  useCustomerBookings,
  useLiveQueue,
  useSlotAvailability,
} from '../hooks/useBookings';
import {
  useCafeMenu,
  useCustomerBookingCafeOrders,
} from '../hooks/useCafe';
import {
  calculateDiscountAmount,
  lookupActiveDiscount,
} from '../hooks/useDiscounts';
import { useServices } from '../hooks/useServices';
import { useBlockedDaysMap, useSlotConfig } from '../hooks/useSlotConfig';
import {
  addDaysToDateKey,
  buildBookingDays,
  getCairoDateKey,
  getWalkInAvailability,
  isBookingImminentOrActive,
  isSlotBlocked,
  isSlotPassedInCairo,
  WALK_IN_SLOT,
} from '../lib/storeInfo';
import type { BilingualMessage, Discount } from '../types';

export function CustomerApp() {
  const { user, profile, signOut } = useAuth();
  const {
    activeMainServices,
    activeAddonServices,
    loading: servicesLoading,
  } = useServices();
  const {
    bookings,
    activeBooking,
    completedBookings,
    loading: bookingsLoading,
  } = useCustomerBookings(user?.uid);
  const {
    availableItems: availableCafeItems,
    loading: cafeMenuLoading,
  } = useCafeMenu(Boolean(user));
  const {
    orders: bookingCafeOrders,
    todayOrders: todayCafeOrders,
    activeOrdersCount: activeCafeOrdersCount,
  } = useCustomerBookingCafeOrders(user?.uid, activeBooking?.id);

  // Live clock tick anchored to Africa/Cairo so passed slots disappear automatically
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const todayDate = useMemo(() => getCairoDateKey(new Date(nowMs)), [nowMs]);
  const tomorrowDate = useMemo(() => addDaysToDateKey(todayDate, 1), [todayDate]);
  const bookingDays = useMemo(() => buildBookingDays(new Date(nowMs)), [nowMs]);

  const [selectedMainId, setSelectedMainId] = useState<string>('');
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(() => getCairoDateKey(new Date()));
  const [selectedSlot, setSelectedSlot] = useState<string>(WALK_IN_SLOT.value);
  const [useFreeWash, setUseFreeWash] = useState(false);

  const dateKeys = useMemo(() => {
    const set = new Set(bookingDays.map((d) => d.dateKey));
    if (selectedDate && selectedDate >= todayDate) {
      set.add(selectedDate);
    }
    return Array.from(set);
  }, [bookingDays, selectedDate, todayDate]);

  const slotCounts = useSlotAvailability(dateKeys, Boolean(user));
  const { config: slotConfig, activeBaysCount, hourlySlots } = useSlotConfig(Boolean(user));
  const blockedDaysMap = useBlockedDaysMap(dateKeys, Boolean(user));

  const todayBlockedSlots = blockedDaysMap[todayDate];
  const walkInAvailability = useMemo(
    () => getWalkInAvailability(slotConfig, todayBlockedSlots, new Date(nowMs)),
    [slotConfig, todayBlockedSlots, nowMs]
  );

  const [activeTab, setActiveTab] = useState<CustomerTab>('book');
  const [ratingToastVisible, setRatingToastVisible] = useState(false);
  const [slotPassedToastVisible, setSlotPassedToastVisible] = useState(false);
  const [walkInClosedToastVisible, setWalkInClosedToastVisible] = useState(false);
  const [cafeOrderToastNumber, setCafeOrderToastNumber] = useState<string | null>(null);
  const [noteSavedToastVisible, setNoteSavedToastVisible] = useState(false);
  const [confirmedBooking, setConfirmedBooking] =
    useState<ConfirmedBookingSummary | null>(null);
  const [cafeCartQuantities, setCafeCartQuantities] = useState<Record<string, number>>({});
  const [cafeCheckoutOpen, setCafeCheckoutOpen] = useState(false);
  const hasAutoRouted = useRef(false);

  useEffect(() => {
    if (!noteSavedToastVisible) return;
    const timer = window.setTimeout(() => setNoteSavedToastVisible(false), 3500);
    return () => window.clearTimeout(timer);
  }, [noteSavedToastVisible]);

  const cafeCartSummary = useMemo(() => {
    let count = 0;
    let total = 0;
    for (const item of availableCafeItems) {
      const qty = cafeCartQuantities[item.id] ?? 0;
      if (qty > 0) {
        count += qty;
        total += item.price * qty;
      }
    }
    return { count, total };
  }, [availableCafeItems, cafeCartQuantities]);

  const handleUpdateCafeQty = (itemId: string, delta: number) => {
    setCafeCartQuantities((prev) => {
      const next = Math.max(0, (prev[itemId] ?? 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: next };
    });
  };

  // Root-level persistent check across all tabs, refreshes, and logins (zero localStorage/sessionStorage)
  const pendingRatingBooking = useMemo(() => {
    const eligible = bookings.filter(
      (b) =>
        (b.status === 'completed' || (b.status as string) === 'picked_up') &&
        b.paymentStatus === 'paid' &&
        b.ratingSubmitted !== true &&
        b.ratingDismissed !== true
    );
    if (eligible.length === 0) return null;
    eligible.sort((a, b) => {
      const aTs = a.paymentConfirmedAt ?? a.updated_at ?? a.created_at;
      const bTs = b.paymentConfirmedAt ?? b.updated_at ?? b.created_at;
      const aMs = aTs && typeof aTs.toMillis === 'function' ? aTs.toMillis() : 0;
      const bMs = bTs && typeof bTs.toMillis === 'function' ? bTs.toMillis() : 0;
      return bMs - aMs;
    });
    return eligible[0];
  }, [bookings]);

  useEffect(() => {
    if (!ratingToastVisible) return;
    const timer = window.setTimeout(() => setRatingToastVisible(false), 3500);
    return () => window.clearTimeout(timer);
  }, [ratingToastVisible]);

  useEffect(() => {
    if (!slotPassedToastVisible) return;
    const timer = window.setTimeout(() => setSlotPassedToastVisible(false), 4500);
    return () => window.clearTimeout(timer);
  }, [slotPassedToastVisible]);

  useEffect(() => {
    if (!walkInClosedToastVisible) return;
    const timer = window.setTimeout(() => setWalkInClosedToastVisible(false), 5000);
    return () => window.clearTimeout(timer);
  }, [walkInClosedToastVisible]);

  useEffect(() => {
    if (!cafeOrderToastNumber) return;
    const timer = window.setTimeout(() => setCafeOrderToastNumber(null), 4000);
    return () => window.clearTimeout(timer);
  }, [cafeOrderToastNumber]);

  useEffect(() => {
    if (!user || bookingsLoading || hasAutoRouted.current) return;
    hasAutoRouted.current = true;

    const currentMs = Date.now();
    const shouldOpenStatus = bookings.some((b) => isBookingImminentOrActive(b, currentMs));
    if (!shouldOpenStatus) return;

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setActiveTab('status');
    });
    return () => {
      cancelled = true;
    };
  }, [user, bookingsLoading, bookings]);

  // Promo code state
  const [promoInput, setPromoInput] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<Discount | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState<BilingualMessage | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [bookingError, setBookingError] = useState<BilingualMessage | null>(null);

  // Only watch live in-progress cars when guest selects "Walk-in Now"
  const { queueCount, estimatedMins } = useLiveQueue(
    Boolean(user) && selectedSlot === WALK_IN_SLOT.value
  );

  const freeWashes = profile?.free_washes ?? 0;
  const effectiveUseFreeWash = useFreeWash && freeWashes > 0;

  const selectedMain = useMemo(
    () =>
      activeMainServices.find((s) => s.id === selectedMainId) ??
      activeMainServices[0] ??
      null,
    [activeMainServices, selectedMainId]
  );

  const selectedAddons = useMemo(
    () => activeAddonServices.filter((a) => selectedAddonIds.includes(a.id)),
    [activeAddonServices, selectedAddonIds]
  );

  const subtotalPrice = useMemo(() => {
    const mainCost = !selectedMain ? 0 : effectiveUseFreeWash ? 0 : selectedMain.price_egp;
    const addonsCost = selectedAddons.reduce((sum, a) => sum + a.price_egp, 0);
    return mainCost + addonsCost;
  }, [selectedMain, selectedAddons, effectiveUseFreeWash]);

  const discountAmount = useMemo(
    () => calculateDiscountAmount(subtotalPrice, appliedDiscount),
    [subtotalPrice, appliedDiscount]
  );

  const totalPrice = Math.max(0, subtotalPrice - discountAmount);

  const selectedDayBlocked = blockedDaysMap[selectedDate];
  const isSelectedDayBlocked = Boolean(selectedDayBlocked?.isFullDayBlocked);

  const upcomingSlotsForSelectedDate = useMemo(() => {
    if (selectedDate < todayDate) return [];
    if (selectedDate === todayDate) {
      return hourlySlots.filter(
        (s) => !isSlotPassedInCairo(selectedDate, s.value, new Date(nowMs))
      );
    }
    return hourlySlots;
  }, [selectedDate, todayDate, hourlySlots, nowMs]);

  const noRemainingSlotsToday =
    selectedDate === todayDate && upcomingSlotsForSelectedDate.length === 0;

  const isWalkInSelected = selectedSlot === WALK_IN_SLOT.value;

  const isSelectedSlotPassed = useMemo(() => {
    if (selectedDate < todayDate) return true;
    if (isWalkInSelected) {
      return selectedDate !== todayDate;
    }
    return isSlotPassedInCairo(selectedDate, selectedSlot, new Date(nowMs));
  }, [selectedDate, todayDate, isWalkInSelected, selectedSlot, nowMs]);

  const isSelectedSlotBlocked = useMemo(() => {
    if (isWalkInSelected) return !walkInAvailability.available;
    if (isSelectedDayBlocked) return true;
    return isSlotBlocked(selectedSlot, selectedDayBlocked?.blockedHours);
  }, [isWalkInSelected, walkInAvailability.available, isSelectedDayBlocked, selectedSlot, selectedDayBlocked]);

  const isSelectedSlotFull = useMemo(() => {
    if (isWalkInSelected) return false;
    if (activeBaysCount === 0) return true;
    const booked = slotCounts[makeSlotKey(selectedDate, selectedSlot)] ?? 0;
    return booked >= activeBaysCount;
  }, [isWalkInSelected, selectedDate, selectedSlot, slotCounts, activeBaysCount]);

  const isSelectedSlotUnavailable = isWalkInSelected
    ? !walkInAvailability.available || selectedDate !== todayDate
    : noRemainingSlotsToday ||
      isSelectedSlotPassed ||
      isSelectedSlotBlocked ||
      isSelectedSlotFull;

  const pickFirstValidSlotForDate = (
    dateKey: string,
    refNow: Date,
    allowWalkIn = true
  ): string => {
    const refToday = getCairoDateKey(refNow);
    const dayBlocked = blockedDaysMap[dateKey];
    const candidates =
      dateKey === refToday
        ? hourlySlots.filter((s) => !isSlotPassedInCairo(dateKey, s.value, refNow))
        : hourlySlots;

    if (
      allowWalkIn &&
      dateKey === refToday &&
      getWalkInAvailability(slotConfig, dayBlocked, refNow).available
    ) {
      return WALK_IN_SLOT.value;
    }

    const firstOpen = candidates.find((s) => {
      if (isSlotBlocked(s.value, dayBlocked?.blockedHours)) return false;
      const booked = slotCounts[makeSlotKey(dateKey, s.value)] ?? 0;
      return activeBaysCount > 0 && booked < activeBaysCount;
    });
    return firstOpen ? firstOpen.value : (candidates[0]?.value ?? '');
  };

  // Automatically switch from Walk-in to Scheduled Booking whenever Walk-in closes or becomes unavailable
  useEffect(() => {
    if (selectedSlot !== WALK_IN_SLOT.value || walkInAvailability.available) return;

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const refNow = new Date(nowMs);
      const refToday = getCairoDateKey(refNow);
      const targetDate = selectedDate >= refToday ? selectedDate : refToday;
      const targetBlocked = blockedDaysMap[targetDate];
      const candidates =
        targetDate === refToday
          ? hourlySlots.filter((s) => !isSlotPassedInCairo(targetDate, s.value, refNow))
          : hourlySlots;

      if (targetDate === refToday && candidates.length === 0) {
        const nextDate = addDaysToDateKey(refToday, 1);
        const nextBlocked = blockedDaysMap[nextDate];
        const nextFirst = hourlySlots.find((s) => {
          if (isSlotBlocked(s.value, nextBlocked?.blockedHours)) return false;
          const booked = slotCounts[makeSlotKey(nextDate, s.value)] ?? 0;
          return activeBaysCount > 0 && booked < activeBaysCount;
        });
        setSelectedDate(nextDate);
        setSelectedSlot(nextFirst?.value ?? hourlySlots[0]?.value ?? '');
        return;
      }

      const firstOpen = candidates.find((s) => {
        if (isSlotBlocked(s.value, targetBlocked?.blockedHours)) return false;
        const booked = slotCounts[makeSlotKey(targetDate, s.value)] ?? 0;
        return activeBaysCount > 0 && booked < activeBaysCount;
      });
      setSelectedDate(targetDate);
      setSelectedSlot(firstOpen?.value ?? candidates[0]?.value ?? '');
    });

    return () => {
      cancelled = true;
    };
  }, [
    selectedSlot,
    walkInAvailability.available,
    selectedDate,
    nowMs,
    blockedDaysMap,
    hourlySlots,
    slotCounts,
    activeBaysCount,
  ]);

  const handleSelectDate = (dateKey: string) => {
    const freshNow = new Date();
    const freshToday = getCairoDateKey(freshNow);
    if (!dateKey || dateKey < freshToday) {
      setBookingError({
        ar: 'لا يمكن اختيار تاريخ سابق',
        en: 'Past dates cannot be selected',
      });
      return;
    }
    setNowMs(freshNow.getTime());
    setSelectedDate(dateKey);
    setBookingError(null);
    // Picking a date inside Scheduled Booking stays in Scheduled Booking mode
    setSelectedSlot(pickFirstValidSlotForDate(dateKey, freshNow, false));
  };

  const triggerWalkInClosedFeedback = (freshNow: Date) => {
    setNowMs(freshNow.getTime());
    setWalkInClosedToastVisible(true);
    setBookingError({
      ar: 'المغسلة مغلقة حالياً للـ Walk-in، يرجى حجز موعد قادم.',
      en: 'Carz is currently closed for walk-ins. Please schedule an upcoming time slot.',
    });
    const freshToday = getCairoDateKey(freshNow);
    const todayCandidates = hourlySlots.filter(
      (s) => !isSlotPassedInCairo(freshToday, s.value, freshNow)
    );
    if (todayCandidates.length === 0) {
      const nextDate = addDaysToDateKey(freshToday, 1);
      setSelectedDate(nextDate);
      setSelectedSlot(pickFirstValidSlotForDate(nextDate, freshNow, false));
    } else {
      setSelectedDate(freshToday);
      setSelectedSlot(pickFirstValidSlotForDate(freshToday, freshNow, false));
    }
  };

  const handleSelectBookingMode = (mode: 'walk_in' | 'scheduled') => {
    const freshNow = new Date();
    const freshToday = getCairoDateKey(freshNow);
    setNowMs(freshNow.getTime());

    if (mode === 'walk_in') {
      const freshAvailability = getWalkInAvailability(
        slotConfig,
        blockedDaysMap[freshToday],
        freshNow
      );
      if (!freshAvailability.available) {
        triggerWalkInClosedFeedback(freshNow);
        return;
      }
      setSelectedDate(freshToday);
      setSelectedSlot(WALK_IN_SLOT.value);
      setBookingError(null);
      return;
    }

    // Scheduled Booking mode (24/7)
    setBookingError(null);
    const targetDate = selectedDate >= freshToday ? selectedDate : freshToday;
    const nextSlot = pickFirstValidSlotForDate(targetDate, freshNow, false);
    if (!nextSlot && targetDate === freshToday) {
      const nextDate = addDaysToDateKey(freshToday, 1);
      setSelectedDate(nextDate);
      setSelectedSlot(pickFirstValidSlotForDate(nextDate, freshNow, false));
    } else {
      setSelectedDate(targetDate);
      setSelectedSlot(nextSlot);
    }
  };

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleApplyPromo = async () => {
    if (!promoInput.trim()) return;
    setPromoError(null);
    setPromoLoading(true);
    try {
      const found = await lookupActiveDiscount(promoInput);
      if (!found) {
        setAppliedDiscount(null);
        setPromoError({
          ar: 'كود الخصم غير صحيح أو متوقف',
          en: 'Invalid or inactive promo code',
        });
      } else {
        setAppliedDiscount(found);
        setPromoInput(found.code);
      }
    } catch (err) {
      console.error('[Carz] Promo lookup error:', err);
      setPromoError({
        ar: 'حصلت مشكلة في التحقق من الكود',
        en: 'Could not verify promo code',
      });
    } finally {
      setPromoLoading(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedDiscount(null);
    setPromoInput('');
    setPromoError(null);
  };

  const triggerSlotPassedFeedback = (freshNow: Date) => {
    setNowMs(freshNow.getTime());
    setSlotPassedToastVisible(true);
    setBookingError({
      ar: 'هذا الميعاد قد فات بالفعل، يرجى اختيار ميعاد آخر.',
      en: 'This time slot has already passed. Please choose an upcoming time.',
    });
    const nextSlot = pickFirstValidSlotForDate(selectedDate, freshNow, false);
    if (nextSlot) setSelectedSlot(nextSlot);
  };

  const handleConfirmBooking = async () => {
    if (!selectedMain || !user) return;

    // Submit-time guard: re-verify date + time and Walk-in working hours in Africa/Cairo
    const freshNow = new Date();
    const freshToday = getCairoDateKey(freshNow);

    if (selectedSlot === WALK_IN_SLOT.value) {
      const freshWalkIn = getWalkInAvailability(
        slotConfig,
        blockedDaysMap[freshToday],
        freshNow
      );
      if (!freshWalkIn.available || selectedDate !== freshToday) {
        triggerWalkInClosedFeedback(freshNow);
        return;
      }
    } else {
      const slotHasPassed =
        selectedDate < freshToday ||
        !selectedSlot ||
        isSlotPassedInCairo(selectedDate, selectedSlot, freshNow);

      if (slotHasPassed) {
        triggerSlotPassedFeedback(freshNow);
        return;
      }
    }

    if (isSelectedSlotUnavailable) return;

    setBookingError(null);
    setSubmitting(true);

    try {
      const created = await createBooking({
        userId: user.uid,
        customerName: profile?.full_name || 'عميل كارز',
        customerPhone: profile?.phone || '',
        carInfo: profile?.car_info || 'سيارة',
        mainService: selectedMain,
        addons: selectedAddons,
        slotDate: selectedDate,
        slotTime: selectedSlot,
        useFreeWash: effectiveUseFreeWash,
        discountCode: appliedDiscount?.code ?? null,
        discountAmount,
      });

      setConfirmedBooking({
        bookingId: created.id,
        ticketCode: created.ticketCode,
        slotDate: selectedDate,
        slotTime: selectedSlot,
        serviceAr: selectedMain.name_ar,
        serviceEn: selectedMain.name_en,
      });

      const resetNow = new Date();
      const resetToday = getCairoDateKey(resetNow);
      setSelectedAddonIds([]);
      setUseFreeWash(false);
      setAppliedDiscount(null);
      setPromoInput('');
      setPromoError(null);
      setSelectedDate(resetToday);
      setSelectedSlot(pickFirstValidSlotForDate(resetToday, resetNow, true));
      setActiveTab('status');
    } catch (err) {
      console.error('[Carz] Booking creation failed:', err);
      const code = err instanceof Error ? err.message : '';
      if (code === 'WALKIN_CLOSED') {
        triggerWalkInClosedFeedback(new Date());
      } else if (code === 'SLOT_PASSED') {
        triggerSlotPassedFeedback(new Date());
      } else if (code === 'DAY_BLOCKED') {
        setBookingError({
          ar: 'الحجز غير متاح في هذا اليوم — اختار يوم تاني',
          en: 'Bookings are closed on this date — please choose another day',
        });
      } else if (code === 'SLOT_BLOCKED') {
        setBookingError({
          ar: 'المعاد ده غير متاح حالياً — اختار معاد تاني',
          en: 'This time slot is unavailable — please pick another hour',
        });
      } else if (code === 'SLOT_FULL') {
        setBookingError({
          ar:
            activeBaysCount === 0
              ? 'الحجز متوقف حالياً، جرب بعد شوية'
              : `المعاد ده اكتمل (${activeBaysCount}/${activeBaysCount} عربيات)، اختار معاد تاني`,
          en:
            activeBaysCount === 0
              ? 'Online booking is temporarily unavailable'
              : `This slot is full (${activeBaysCount}/${activeBaysCount} bays) — pick another time`,
        });
      } else {
        setBookingError({
          ar: 'معرفناش نأكد الحجز دلوقتي، جرب تاني',
          en: 'Could not confirm booking — please try again',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleUseFreeWashFromLoyalty = () => {
    if (freeWashes > 0) {
      setUseFreeWash(true);
    }
    setActiveTab('book');
  };

  const handleCancelBooking = async (bookingId: string) => {
    setCancelling(true);
    try {
      await cancelBooking(bookingId);
    } catch (err) {
      console.error('[Carz] Failed cancelling booking:', err);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <CustomerShell
      activeTab={activeTab}
      onTabChange={(tab) => {
        setActiveTab(tab);
        setBookingError(null);
      }}
      hasActiveWash={Boolean(activeBooking)}
      cafeBadgeCount={cafeCartSummary.count + activeCafeOrdersCount}
      onSignOut={() => void signOut()}
      bottomSlot={
        activeTab === 'book' ? (
          <ConfirmBookingBar
            totalPrice={totalPrice}
            disabled={!selectedMain || isSelectedSlotUnavailable}
            submitting={submitting}
            onConfirm={handleConfirmBooking}
          />
        ) : activeTab === 'cafe' && cafeCartSummary.count > 0 ? (
          <CafeCartBar
            itemCount={cafeCartSummary.count}
            totalAmount={cafeCartSummary.total}
            onOpenCheckout={() => setCafeCheckoutOpen(true)}
          />
        ) : undefined
      }
    >
      {activeTab === 'book' && (
        <ReserveTab
          queueCount={queueCount}
          estimatedMins={estimatedMins}
          mainServices={activeMainServices}
          addonServices={activeAddonServices}
          servicesLoading={servicesLoading}
          selectedMain={selectedMain}
          onSelectMain={setSelectedMainId}
          selectedAddonIds={selectedAddonIds}
          onToggleAddon={toggleAddon}
          freeWashes={freeWashes}
          useFreeWash={effectiveUseFreeWash}
          onToggleFreeWash={() => setUseFreeWash((prev) => !prev)}
          bookingDays={bookingDays}
          todayDate={todayDate}
          tomorrowDate={tomorrowDate}
          nowMs={nowMs}
          selectedDate={selectedDate}
          onSelectDate={handleSelectDate}
          selectedSlot={selectedSlot}
          onSelectSlot={(slot) => {
            setSelectedSlot(slot);
            setBookingError(null);
          }}
          walkInAvailability={walkInAvailability}
          onSelectBookingMode={handleSelectBookingMode}
          slotCounts={slotCounts}
          hourlySlots={hourlySlots}
          activeBaysCount={activeBaysCount}
          blockedDaysMap={blockedDaysMap}
          promoInput={promoInput}
          onPromoInputChange={(val) => {
            setPromoInput(val);
            if (promoError) setPromoError(null);
          }}
          appliedDiscount={appliedDiscount}
          discountAmount={discountAmount}
          promoLoading={promoLoading}
          promoError={promoError}
          onApplyPromo={() => void handleApplyPromo()}
          onRemovePromo={handleRemovePromo}
          error={bookingError}
        />
      )}

      {activeTab === 'status' && (
        <StatusTab
          activeBooking={activeBooking}
          availableCafeItems={availableCafeItems}
          bookingCafeOrders={bookingCafeOrders}
          customerId={user?.uid ?? ''}
          loading={bookingsLoading}
          cancelling={cancelling}
          onGoToReserve={() => setActiveTab('book')}
          onCancelBooking={handleCancelBooking}
        />
      )}

      {activeTab === 'cafe' && (
        <CustomerCafeTab
          availableItems={availableCafeItems}
          menuLoading={cafeMenuLoading}
          todayOrders={todayCafeOrders}
          activeBooking={activeBooking}
          customerId={user?.uid ?? ''}
          customerName={profile?.full_name || ''}
          customerPhone={profile?.phone || ''}
          quantities={cafeCartQuantities}
          onUpdateQty={handleUpdateCafeQty}
          onClearCart={() => setCafeCartQuantities({})}
          checkoutOpen={cafeCheckoutOpen}
          onCloseCheckout={() => setCafeCheckoutOpen(false)}
          onOrderPlaced={(orderNumber) => setCafeOrderToastNumber(orderNumber)}
        />
      )}

      {activeTab === 'loyalty' && (
        <LoyaltyTab
          profile={profile}
          completedBookings={completedBookings}
          bookingsLoading={bookingsLoading}
          onUseFreeWashNow={handleUseFreeWashFromLoyalty}
        />
      )}

      {confirmedBooking && (
        <BookingConfirmationModal
          booking={confirmedBooking}
          onNoteSaved={() => setNoteSavedToastVisible(true)}
          onClose={() => {
            setConfirmedBooking(null);
            setActiveTab('status');
          }}
        />
      )}

      {pendingRatingBooking && !confirmedBooking && (
        <WashRatingModal
          booking={pendingRatingBooking}
          onSubmitted={() => setRatingToastVisible(true)}
        />
      )}

      {noteSavedToastVisible &&
        createPortal(
          <div
            id="special-request-saved-toast"
            role="status"
            className="fixed bottom-24 inset-x-4 z-[110] flex justify-center pointer-events-none"
          >
            <div className="rounded-2xl bg-[#10221D] border border-[#10B981]/60 px-4 py-3 shadow-2xl flex items-center gap-2.5 text-[#10B981]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div className="flex flex-col text-start">
                <span className="text-[13px] font-black text-white leading-snug">
                  تم حفظ ملاحظتك للفريق بنجاح!
                </span>
                <span dir="ltr" className="text-[11px] font-medium text-[#10B981] leading-tight">
                  Your request was saved for the wash team!
                </span>
              </div>
            </div>
          </div>,
          document.body
        )}

      {ratingToastVisible &&
        createPortal(
          <div
            role="status"
            className="fixed bottom-24 inset-x-4 z-[110] flex justify-center pointer-events-none"
          >
            <div className="rounded-2xl bg-[#10221D] border border-[#10B981]/60 px-4 py-3 shadow-2xl flex items-center gap-2.5 text-[#10B981]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span className="text-[13.5px] font-black text-white">
                شكراً لتقييمك! •{' '}
                <span dir="ltr" className="text-[#10B981]">
                  Thank you for your feedback!
                </span>
              </span>
            </div>
          </div>,
          document.body
        )}

      {cafeOrderToastNumber &&
        createPortal(
          <div
            id="cafe-order-toast"
            role="status"
            className="fixed bottom-24 inset-x-4 z-[110] flex justify-center pointer-events-none"
          >
            <div className="rounded-2xl bg-[#1D1610] border border-amber-400/65 px-4 py-3 shadow-2xl flex items-center gap-2.5 max-w-md">
              <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0" />
              <div className="flex flex-col text-start">
                <span className="text-[13px] font-black text-white leading-snug">
                  تم إرسال طلبك للكافيه{' '}
                  <span className="ltr-num text-amber-300">{cafeOrderToastNumber}</span>
                </span>
                <span dir="ltr" className="text-[11px] font-medium text-amber-200/80 leading-tight">
                  Order sent to Carz Cafe — track it live above!
                </span>
              </div>
            </div>
          </div>,
          document.body
        )}

      {slotPassedToastVisible &&
        createPortal(
          <div
            id="slot-passed-toast"
            role="alert"
            className="fixed bottom-24 inset-x-4 z-[110] flex justify-center pointer-events-none"
          >
            <div className="rounded-2xl bg-[#241317] border border-[#DC2626]/65 px-4 py-3 shadow-2xl flex items-center gap-2.5 max-w-md">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
              <div className="flex flex-col text-start">
                <span className="text-[13px] font-black text-white leading-snug">
                  هذا الميعاد قد فات بالفعل، يرجى اختيار ميعاد آخر.
                </span>
                <span dir="ltr" className="text-[11px] font-medium text-red-200/85 leading-tight">
                  This time slot has already passed. Please choose an upcoming time.
                </span>
              </div>
            </div>
          </div>,
          document.body
        )}

      {walkInClosedToastVisible &&
        createPortal(
          <div
            id="walkin-closed-toast"
            role="alert"
            className="fixed bottom-24 inset-x-4 z-[110] flex justify-center pointer-events-none"
          >
            <div className="rounded-2xl bg-[#241317] border border-amber-500/65 px-4 py-3 shadow-2xl flex items-center gap-2.5 max-w-md">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
              <div className="flex flex-col text-start">
                <span className="text-[13px] font-black text-white leading-snug">
                  المغسلة مغلقة حالياً للـ Walk-in، يرجى حجز موعد قادم.
                </span>
                <span dir="ltr" className="text-[11px] font-medium text-amber-200/85 leading-tight">
                  Carz is currently closed for walk-ins. Please schedule an upcoming time slot.
                </span>
              </div>
            </div>
          </div>,
          document.body
        )}
    </CustomerShell>
  );
}
