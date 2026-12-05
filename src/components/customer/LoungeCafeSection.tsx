import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Banknote,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  Loader2,
  Minus,
  Plus,
  Receipt,
  Sparkles,
  X,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import {
  CAFE_CATEGORIES,
  createAppCafeOrder,
} from '../../hooks/useCafe';
import type {
  BilingualMessage,
  Booking,
  CafeAppPaymentOption,
  CafeMenuItem,
  CafeOrder,
  CafeOrderStatus,
} from '../../types';

interface LoungeCafeSectionProps {
  activeBooking: Booking;
  availableMenuItems: CafeMenuItem[];
  bookingCafeOrders: CafeOrder[];
  customerId: string;
}

const ORDER_STATUS_META: Record<
  CafeOrderStatus,
  { ar: string; en: string; className: string; icon: typeof Clock; step: number }
> = {
  pending: {
    ar: 'تم الاستلام',
    en: 'Order Received',
    className: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
    icon: Clock,
    step: 1,
  },
  preparing: {
    ar: 'جاري التحضير',
    en: 'Preparing',
    className: 'bg-[#38BDF8]/20 border-[#38BDF8]/50 text-[#38BDF8]',
    icon: ChefHat,
    step: 2,
  },
  delivered: {
    ar: 'تم التقديم',
    en: 'Delivered',
    className: 'bg-[#10B981]/20 border-[#10B981]/50 text-[#10B981]',
    icon: CheckCircle2,
    step: 3,
  },
};

export function LoungeCafeSection({
  activeBooking,
  availableMenuItems,
  bookingCafeOrders,
  customerId,
}: LoungeCafeSectionProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState('');
  const [paymentOption, setPaymentOption] = useState<CafeAppPaymentOption>('cash_lounge');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<BilingualMessage | null>(null);

  const canShowUpsell =
    (activeBooking.status === 'waiting' ||
      activeBooking.status === 'washing' ||
      (activeBooking.status as string) === 'confirmed' ||
      (activeBooking.status as string) === 'in_progress') &&
    availableMenuItems.length > 0;

  const groupedMenu = useMemo(() => {
    return CAFE_CATEGORIES.map((cat) => ({
      ...cat,
      items: availableMenuItems.filter((item) => item.category === cat.id),
    })).filter((group) => group.items.length > 0);
  }, [availableMenuItems]);

  const selectedOrderItems = useMemo(() => {
    return availableMenuItems
      .filter((item) => (quantities[item.id] ?? 0) > 0)
      .map((item) => ({
        menuItemId: item.id,
        name: item.name,
        price: item.price,
        quantity: quantities[item.id] ?? 0,
      }));
  }, [availableMenuItems, quantities]);

  const totalAmount = useMemo(
    () => selectedOrderItems.reduce((sum, i) => sum + i.price * i.quantity, 0),
    [selectedOrderItems]
  );

  const totalItemsCount = useMemo(
    () => selectedOrderItems.reduce((sum, i) => sum + i.quantity, 0),
    [selectedOrderItems]
  );

  const updateQty = (itemId: string, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0, (prev[itemId] ?? 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: next };
    });
  };

  const handleSubmitOrder = async () => {
    if (selectedOrderItems.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      await createAppCafeOrder({
        bookingId: activeBooking.id,
        customerId,
        customerName: activeBooking.customer_name || 'عميل كارز',
        customerPhone: activeBooking.customer_phone || '',
        carInfo: activeBooking.car_info || '',
        items: selectedOrderItems,
        notes,
        totalAmount,
        paymentOption,
      });
      setQuantities({});
      setNotes('');
      setPaymentOption('cash_lounge');
      setDrawerOpen(false);
    } catch (err) {
      console.error('[Carz Cafe] App order submit error:', err);
      setError({
        ar: 'معرفناش نبعت الطلب دلوقتي، جرب تاني',
        en: 'Could not place your order — please try again',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!canShowUpsell && bookingCafeOrders.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3.5">
      {/* Live Drink Order Status Cards linked to this wash */}
      {bookingCafeOrders.length > 0 && (
        <section className="rounded-2xl p-4 bg-[#181410] border border-amber-500/40 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Coffee className="w-4 h-4 text-amber-400" />
              <BilingualLabel
                ar="طلبات الكافيه الخاصة بك"
                en="Your Lounge Drink Orders"
                size="sm"
                arClassName="text-amber-200"
              />
            </div>
            <span className="ltr-num text-[11px] font-bold text-amber-300/80">
              {bookingCafeOrders.length}
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {bookingCafeOrders.map((order) => {
              const meta = ORDER_STATUS_META[order.status];
              const StatusIcon = meta.icon;

              return (
                <div
                  key={order.id}
                  className="rounded-xl bg-[#0E1117] border border-[#263042] p-3.5 flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="ltr-num text-[13px] font-black text-white">
                      {order.orderNumber}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-extrabold ${meta.className}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5" />
                      {meta.ar} • {meta.en}
                    </span>
                  </div>

                  {/* Compact 3-step progress bar */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['pending', 'preparing', 'delivered'] as const).map((stepKey) => {
                      const stepMeta = ORDER_STATUS_META[stepKey];
                      const reached = meta.step >= stepMeta.step;
                      return (
                        <div key={stepKey} className="flex flex-col gap-1">
                          <div
                            className={`h-1.5 rounded-full transition-all ${
                              reached
                                ? stepKey === 'delivered'
                                  ? 'bg-[#10B981]'
                                  : stepKey === 'preparing'
                                    ? 'bg-[#38BDF8]'
                                    : 'bg-amber-400'
                                : 'bg-[#263042]'
                            }`}
                          />
                          <span
                            className={`text-[10px] font-bold text-center ${
                              reached ? 'text-white' : 'text-[#64748B]'
                            }`}
                          >
                            {stepMeta.ar}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {order.items.map((item, idx) => (
                      <span
                        key={`${item.menuItemId}-${idx}`}
                        className="rounded-lg bg-[#141923] border border-[#263042] px-2 py-1 text-[11.5px] font-semibold text-[#E2E8F0]"
                      >
                        <span className="ltr-num font-black text-amber-300">
                          {item.quantity}×
                        </span>{' '}
                        {item.name}
                      </span>
                    ))}
                  </div>

                  {order.notes && (
                    <p className="text-[11.5px] text-[#94A3B8]">
                      ملاحظة: {order.notes}
                    </p>
                  )}

                  <div className="flex items-center justify-between text-[12px] pt-1 border-t border-[#263042]/70">
                    <span className="text-[#94A3B8] font-semibold">
                      {order.paymentOption === 'add_to_wash_bill'
                        ? 'مضاف على حساب الغسلة • Wash Bill'
                        : 'كاش في الاستراحة • Cash in Lounge'}
                    </span>
                    <span className="ltr-num font-black text-amber-300">
                      {order.totalAmount} EGP
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Marketing-Focused Warm Cafe Upsell Banner */}
      {canShowUpsell && (
        <section
          id="lounge-cafe-upsell-banner"
          className="relative overflow-hidden rounded-2xl p-5 border border-amber-500/50 bg-gradient-to-br from-[#25180F] via-[#1B130E] to-[#141112] shadow-[0_12px_32px_-14px_rgba(245,158,11,0.45)] flex flex-col gap-3.5"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/50 text-amber-300 flex items-center justify-center shrink-0 shadow-[0_0_20px_-4px_rgba(245,158,11,0.55)]">
              <Coffee className="w-6 h-6" />
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <h2 className="text-[16px] font-black text-amber-100 leading-snug">
                استمتع بمشروبك في الاستراحة لحد ما عربيتك تخلص ☕
              </h2>
              <p dir="ltr" className="text-[12px] font-semibold text-amber-200/80 leading-snug">
                Waiting in the lounge? Treat yourself while we detail your car ☕
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <p className="text-[13px] font-semibold text-[#E2E8F0]">
              اطلب مشروبك المفضل يوصلك لحد مكانك
            </p>
            <p dir="ltr" className="text-[11.5px] text-amber-200/65">
              Fresh coffee, tea &amp; cold drinks delivered straight to your seat
            </p>
          </div>

          <button
            id="lounge-order-drink-btn"
            type="button"
            onClick={() => {
              setError(null);
              setDrawerOpen(true);
            }}
            className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-[#140E0A] py-3 px-4 flex items-center justify-center gap-2 font-black transition-all cursor-pointer shadow-[0_8px_20px_-6px_rgba(245,158,11,0.55)]"
          >
            <Coffee className="w-4 h-4 shrink-0" />
            <span className="text-[14px]">اطلب مشروبك الآن</span>
            <span className="opacity-50">•</span>
            <span dir="ltr" className="text-[12.5px] font-extrabold">
              Order a Drink
            </span>
          </button>
        </section>
      )}

      {/* Slide-Up Customer Cafe Ordering Drawer (Portaled to document.body for iOS scroll reliability) */}
      {drawerOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => !submitting && setDrawerOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Carz Lounge Cafe Menu"
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[88dvh] rounded-t-3xl sm:rounded-3xl bg-[#141923] border border-amber-500/40 flex flex-col overflow-hidden shadow-2xl"
            >
              {/* Drawer Header */}
              <div className="shrink-0 px-5 py-4 border-b border-[#263042] flex items-center justify-between gap-3 bg-[#1A1410]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/45 text-amber-300 flex items-center justify-center">
                    <Coffee className="w-5 h-5" />
                  </div>
                  <BilingualLabel
                    ar="منيو الاستراحة"
                    en="Carz Lounge Menu"
                    size="md"
                    arClassName="text-amber-100"
                  />
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="w-9 h-9 rounded-xl bg-[#0B0E14] border border-[#263042] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Menu + Notes + Payment Option */}
              <div className="flex-1 min-h-0 app-scroll px-5 py-4 flex flex-col gap-5">
                {groupedMenu.map((group) => (
                  <div key={group.id} className="flex flex-col gap-2.5">
                    <BilingualLabel
                      ar={group.ar}
                      en={group.en}
                      size="sm"
                      arClassName="text-amber-300"
                    />

                    <div className="flex flex-col gap-2">
                      {group.items.map((item) => {
                        const qty = quantities[item.id] ?? 0;
                        return (
                          <div
                            key={item.id}
                            className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 transition-colors ${
                              qty > 0
                                ? 'bg-[#1D1712] border-amber-400/60'
                                : 'bg-[#0E131C] border-[#263042]'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[14.5px] font-extrabold text-white">
                                  {item.name}
                                </span>
                                {item.badgeText && (
                                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/20 border border-amber-400/45 px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                                    <Sparkles className="w-2.5 h-2.5" />
                                    {item.badgeText}
                                  </span>
                                )}
                              </div>
                              <span className="ltr-num text-[13px] font-black text-amber-300 block mt-0.5">
                                {item.price} EGP
                              </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {qty > 0 && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => updateQty(item.id, -1)}
                                    aria-label={`Remove ${item.name}`}
                                    className="w-8 h-8 rounded-lg bg-[#141923] border border-[#263042] text-white flex items-center justify-center cursor-pointer"
                                  >
                                    <Minus className="w-4 h-4" />
                                  </button>
                                  <span className="ltr-num min-w-[20px] text-center text-[15px] font-black text-white">
                                    {qty}
                                  </span>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, 1)}
                                aria-label={`Add ${item.name}`}
                                className="w-8 h-8 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#140E0A] flex items-center justify-center cursor-pointer"
                              >
                                <Plus className="w-4 h-4 stroke-[2.6]" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* Prep Note */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="customer-cafe-notes">
                    <BilingualLabel
                      ar="ملاحظات التحضير (اختياري)"
                      en="Prep Notes (Optional)"
                      size="xs"
                    />
                  </label>
                  <input
                    id="customer-cafe-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="سكر مظبوط، طاولة 2 / Medium sugar, table 2"
                    className="carz-input rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
                  />
                </div>

                {/* Payment Option Toggle */}
                <div className="flex flex-col gap-2">
                  <BilingualLabel ar="طريقة الدفع" en="Payment Option" size="xs" />
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPaymentOption('cash_lounge')}
                      className={`rounded-xl p-3 border flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        paymentOption === 'cash_lounge'
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8]'
                      }`}
                    >
                      <Banknote className="w-4 h-4" />
                      <BilingualLabel
                        ar="كاش في الاستراحة"
                        en="Pay Cash in Lounge"
                        size="xs"
                        align="center"
                        arClassName={
                          paymentOption === 'cash_lounge' ? 'text-amber-200' : 'text-white'
                        }
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentOption('add_to_wash_bill')}
                      className={`rounded-xl p-3 border flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        paymentOption === 'add_to_wash_bill'
                          ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-[#38BDF8]'
                          : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8]'
                      }`}
                    >
                      <Receipt className="w-4 h-4" />
                      <BilingualLabel
                        ar="إضافة على حساب الغسلة"
                        en="Add to Wash Bill"
                        size="xs"
                        align="center"
                        arClassName={
                          paymentOption === 'add_to_wash_bill'
                            ? 'text-[#38BDF8]'
                            : 'text-white'
                        }
                      />
                    </button>
                  </div>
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

              {/* Pinned Footer CTA */}
              <div className="shrink-0 px-5 py-4 border-t border-[#263042] bg-[#141923] pb-[max(1rem,env(safe-area-inset-bottom))]">
                <button
                  id="customer-submit-cafe-order-btn"
                  type="button"
                  disabled={totalItemsCount === 0 || submitting}
                  onClick={() => void handleSubmitOrder()}
                  className="w-full rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 disabled:cursor-not-allowed text-[#140E0A] py-3.5 px-4 flex items-center justify-between gap-3 font-black transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    {submitting ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Coffee className="w-5 h-5" />
                    )}
                    <span className="text-[15px]">
                      تأكيد الطلب ({totalItemsCount})
                    </span>
                  </div>
                  <span className="ltr-num text-[16px] font-black">
                    {totalAmount} EGP
                  </span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
