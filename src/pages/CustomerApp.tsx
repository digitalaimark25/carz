import { useMemo, useState } from 'react';
import { CustomerShell, type CustomerTab } from '../components/CustomerShell';
import { LoyaltyTab } from '../components/customer/LoyaltyTab';
import { ConfirmBookingBar, ReserveTab } from '../components/customer/ReserveTab';
import { StatusTab } from '../components/customer/StatusTab';
import { useAuth } from '../context/useAuth';
import {
  createBooking,
  useCustomerBookings,
  useLiveQueue,
} from '../hooks/useBookings';
import { useServices } from '../hooks/useServices';
import { CARZ_TIME_SLOTS } from '../lib/storeInfo';
import type { BilingualMessage } from '../types';

export function CustomerApp() {
  const { user, profile, signOut } = useAuth();
  const { mainServices, addonServices, loading: servicesLoading } = useServices();
  const { queueCount, estimatedMins } = useLiveQueue(Boolean(user));
  const {
    activeBooking,
    completedBookings,
    loading: bookingsLoading,
  } = useCustomerBookings(user?.uid);

  const [activeTab, setActiveTab] = useState<CustomerTab>('book');
  const [selectedMainId, setSelectedMainId] = useState<string>('');
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string>(CARZ_TIME_SLOTS[0].value);
  const [useFreeWash, setUseFreeWash] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<BilingualMessage | null>(null);

  const freeWashes = profile?.free_washes ?? 0;
  const effectiveUseFreeWash = useFreeWash && freeWashes > 0;

  const selectedMain = useMemo(
    () => mainServices.find((s) => s.id === selectedMainId) ?? mainServices[0] ?? null,
    [mainServices, selectedMainId]
  );

  const selectedAddons = useMemo(
    () => addonServices.filter((a) => selectedAddonIds.includes(a.id)),
    [addonServices, selectedAddonIds]
  );

  const totalPrice = useMemo(() => {
    const mainCost = !selectedMain ? 0 : effectiveUseFreeWash ? 0 : selectedMain.price_egp;
    const addonsCost = selectedAddons.reduce((sum, a) => sum + a.price_egp, 0);
    return mainCost + addonsCost;
  }, [selectedMain, selectedAddons, effectiveUseFreeWash]);

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirmBooking = async () => {
    if (!selectedMain || !user) return;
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
        slotTime: selectedSlot,
        useFreeWash: effectiveUseFreeWash,
      });

      setSelectedAddonIds([]);
      setUseFreeWash(false);
      setSelectedSlot(CARZ_TIME_SLOTS[0].value);
      setActiveTab('status');
    } catch (err) {
      console.error('[Carz] Booking creation failed:', err);
      setBookingError({
        ar: 'معرفناش نأكد الحجز دلوقتي، جرب تاني',
        en: 'Could not confirm booking — please try again',
      });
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
            disabled={!selectedMain}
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
          mainServices={mainServices}
          addonServices={addonServices}
          servicesLoading={servicesLoading}
          selectedMain={selectedMain}
          onSelectMain={setSelectedMainId}
          selectedAddonIds={selectedAddonIds}
          onToggleAddon={toggleAddon}
          freeWashes={freeWashes}
          useFreeWash={effectiveUseFreeWash}
          onToggleFreeWash={() => setUseFreeWash((prev) => !prev)}
          selectedSlot={selectedSlot}
          onSelectSlot={setSelectedSlot}
          error={bookingError}
        />
      )}

      {activeTab === 'status' && (
        <StatusTab
          activeBooking={activeBooking}
          loading={bookingsLoading}
          onGoToReserve={() => setActiveTab('book')}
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
    </CustomerShell>
  );
}
