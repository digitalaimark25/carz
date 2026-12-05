import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2 } from 'lucide-react';
import { CustomerShell, type CustomerTab } from '../components/CustomerShell';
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
import {
  buildBookingDays,
  CARZ_HOURLY_SLOTS,
  CARZ_STORE,
  isBookingImminentOrActive,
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
  const { availableItems: availableCafeItems } = useCafeMenu(Boolean(user));
  const { orders: bookingCafeOrders } = useCustomerBookingCafeOrders(
    user?.uid,
    activeBooking?.id
  );

  const bookingDays = useMemo(() => buildBookingDays(), []);
  const dateKeys = useMemo(() => bookingDays.map((d) => d.dateKey), [bookingDays]);
  const slotCounts = useSlotAvailability(dateKeys, Boolean(user));

  const [activeTab, setActiveTab] = useState<CustomerTab>('book');
  const [ratingToastVisible, setRatingToastVisible] = useState(false);
  const hasAutoRouted = useRef(false);

  const pendingRatingBooking = useMemo(
    () =>
      bookings.find(
        (b) =>
          (b.status === 'completed' || (b.status as string) === 'picked_up') &&
          b.paymentStatus === 'paid' &&
          !b.ratingSubmitted &&
          !b.ratingDismissed
      ) ?? null,
    [bookings]
  );

  useEffect(() => {
    if (!ratingToastVisible) return;
    const timer = window.setTimeout(() => setRatingToastVisible(false), 3500);
    return () => window.clearTimeout(timer);
  }, [ratingToastVisible]);

  useEffect(() => {
    if (!user || bookingsLoading || hasAutoRouted.current) return;
    hasAutoRouted.current = true;

    const nowMs = Date.now();
    const shouldOpenStatus = bookings.some((b) => isBookingImminentOrActive(b, nowMs));
    if (!shouldOpenStatus) return;

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setActiveTab('status');
    });
    return () => {
      cancelled = true;
    };
  }, [user, bookingsLoading, bookings]);

  const [selectedMainId, setSelectedMainId] = useState<string>('');
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(() => bookingDays[0].dateKey);
  const [selectedSlot, setSelectedSlot] = useState<string>(WALK_IN_SLOT.value);
  const [useFreeWash, setUseFreeWash] = useState(false);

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

  const isSelectedSlotFull = useMemo(() => {
    if (selectedSlot === WALK_IN_SLOT.value) return false;
    const booked = slotCounts[makeSlotKey(selectedDate, selectedSlot)] ?? 0;
    return booked >= CARZ_STORE.maxCarsPerSlot;
  }, [selectedDate, selectedSlot, slotCounts]);

  const handleSelectDate = (dateKey: string) => {
    setSelectedDate(dateKey);
    setBookingError(null);
    const dayObj = bookingDays.find((d) => d.dateKey === dateKey);
    if (dayObj?.isToday) {
      setSelectedSlot(WALK_IN_SLOT.value);
    } else {
      const firstOpen = CARZ_HOURLY_SLOTS.find(
        (s) => (slotCounts[makeSlotKey(dateKey, s.value)] ?? 0) < CARZ_STORE.maxCarsPerSlot
      );
      setSelectedSlot(firstOpen ? firstOpen.value : CARZ_HOURLY_SLOTS[0].value);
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

  const handleConfirmBooking = async () => {
    if (!selectedMain || !user || isSelectedSlotFull) return;
    setBookingError(null);
    setSubmitting(true);

    try {
      await createBooking({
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

      setSelectedAddonIds([]);
      setUseFreeWash(false);
      setAppliedDiscount(null);
      setPromoInput('');
      setPromoError(null);
      setSelectedDate(bookingDays[0].dateKey);
      setSelectedSlot(WALK_IN_SLOT.value);
      setActiveTab('status');
    } catch (err) {
      console.error('[Carz] Booking creation failed:', err);
      const isSlotFull = err instanceof Error && err.message === 'SLOT_FULL';
      setBookingError(
        isSlotFull
          ? {
              ar: 'المعاد ده اكتمل (4 عربيات)، اختار معاد تاني',
              en: 'This 1-hour slot is full (4/4 cars) — pick another time',
            }
          : {
              ar: 'معرفناش نأكد الحجز دلوقتي، جرب تاني',
              en: 'Could not confirm booking — please try again',
            }
      );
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
      onSignOut={() => void signOut()}
      bottomSlot={
        activeTab === 'book' ? (
          <ConfirmBookingBar
            totalPrice={totalPrice}
            disabled={!selectedMain || isSelectedSlotFull}
            submitting={submitting}
            onConfirm={handleConfirmBooking}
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
          selectedDate={selectedDate}
          onSelectDate={handleSelectDate}
          selectedSlot={selectedSlot}
          onSelectSlot={(slot) => {
            setSelectedSlot(slot);
            setBookingError(null);
          }}
          slotCounts={slotCounts}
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

      {activeTab === 'loyalty' && (
        <LoyaltyTab
          profile={profile}
          completedBookings={completedBookings}
          bookingsLoading={bookingsLoading}
          onUseFreeWashNow={handleUseFreeWashFromLoyalty}
        />
      )}

      {pendingRatingBooking && (
        <WashRatingModal
          booking={pendingRatingBooking}
          onSubmitted={() => setRatingToastVisible(true)}
        />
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
    </CustomerShell>
  );
}
