import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Banknote,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  ExternalLink,
  Loader2,
  Minus,
  Plus,
  Receipt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import { INSTAPAY_PAYMENT_LINK } from '../../config/paymentConfig';
import { CAFE_CATEGORIES, createAppCafeOrder } from '../../hooks/useCafe';
import type {
  BilingualMessage,
  Booking,
  CafeAppPaymentOption,
  CafeCategory,
  CafeMenuItem,
  CafeOrder,
  PaymentMethod,
} from '../../types';

type CafePaymentChoice = 'cash' | 'instapay' | 'wash_bill';

interface CustomerCafeTabProps {
  availableItems: CafeMenuItem[];
  menuLoading: boolean;
  todayOrders: CafeOrder[];
  activeBooking: Booking | null;
  customerId: string;
  customerName: string;
  customerPhone: string;
  quantities: Record<string, number>;
  onUpdateQty: (itemId: string, delta: number) => void;
  onClearCart: () => void;
  checkoutOpen: boolean;
  onCloseCheckout: () => void;
  onOrderPlaced: (orderNumber: string) => void;
}

function getOrderStatusMeta(status: string): {
  ar: string;
  en: string;
  className: string;
  icon: typeof Clock;
  step: number;
} {
  if (status === 'delivered' || status === 'completed') {
    return {
      ar: 'تم التسليم',
      en: 'Completed',
      className: 'bg-[#10B981]/20 border-[#10B981]/50 text-[#10B981]',
      icon: CheckCircle2,
      step: 4,
    };
  }
  if (status === 'ready') {
    return {
      ar: 'جاهز',
      en: 'Ready',
      className: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
      icon: CheckCircle2,
      step: 3,
    };
  }
  if (status === 'preparing') {
    return {
      ar: 'جاري التحضير',
      en: 'Preparing',
      className: 'bg-[#38BDF8]/20 border-[#38BDF8]/50 text-[#38BDF8]',
      icon: ChefHat,
      step: 2,
    };
  }
  return {
    ar: 'قيد الانتظار',
    en: 'Pending',
    className: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
    icon: Clock,
    step: 1,
  };
}

function formatPaymentLabel(order: CafeOrder): string {
  if (order.paymentOption === 'add_to_wash_bill') {
    return 'على حساب الغسلة • Wash Bill';
  }
  if (order.paymentMethod === 'instapay') {
    return 'إنستاباي • InstaPay';
  }
  if (order.paymentMethod === 'vodafone_cash') {
    return 'فودافون كاش • Vodafone Cash';
  }
  return 'كاش • Cash';
}

export function CustomerCafeTab({
  availableItems,
  menuLoading,
  todayOrders,
  activeBooking,
  customerId,
  customerName,
  customerPhone,
  quantities,
  onUpdateQty,
  onClearCart,
  checkoutOpen,
  onCloseCheckout,
  onOrderPlaced,
}: CustomerCafeTabProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | CafeCategory>('all');
  const [ordersExpanded, setOrdersExpanded] = useState(true);
  const [tableNote, setTableNote] = useState('');
  const [paymentChoice, setPaymentChoice] = useState<CafePaymentChoice>('cash');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<BilingualMessage | null>(null);

  const canLinkWashBill = Boolean(
    activeBooking &&
      (activeBooking.status === 'waiting' ||
        activeBooking.status === 'washing' ||
        (activeBooking.status as string) === 'confirmed' ||
        (activeBooking.status as string) === 'in_progress')
  );

  const filteredItems = useMemo(() => {
    if (selectedCategory === 'all') return availableItems;
    return availableItems.filter((item) => item.category === selectedCategory);
  }, [availableItems, selectedCategory]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CafeCategory, number> = {
      hot_drinks: 0,
      cold_drinks: 0,
      snacks: 0,
    };
    for (const item of availableItems) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, [availableItems]);

  const selectedOrderItems = useMemo(() => {
    return availableItems
      .filter((item) => (quantities[item.id] ?? 0) > 0)
      .map((item) => ({
        menuItemId: item.id,
        name: item.name,
        price: item.price,
        quantity: quantities[item.id] ?? 0,
      }));
  }, [availableItems, quantities]);

  const totalAmount = useMemo(
    () => selectedOrderItems.reduce((sum, i) => sum + i.price * i.quantity, 0),
    [selectedOrderItems]
  );

  const totalItemsCount = useMemo(
    () => selectedOrderItems.reduce((sum, i) => sum + i.quantity, 0),
    [selectedOrderItems]
  );

  const activeOrdersCount = useMemo(
    () => todayOrders.filter((o) => o.status !== 'delivered').length,
    [todayOrders]
  );

  const effectivePaymentChoice: CafePaymentChoice =
    paymentChoice === 'wash_bill' && !canLinkWashBill ? 'cash' : paymentChoice;

  const handleSubmitOrder = async () => {
    if (selectedOrderItems.length === 0 || !customerId) return;
    setSubmitting(true);
    setError(null);

    const paymentOption: CafeAppPaymentOption =
      effectivePaymentChoice === 'wash_bill' ? 'add_to_wash_bill' : 'cash_lounge';
    const paymentMethod: PaymentMethod | null =
      effectivePaymentChoice === 'wash_bill' ? null : effectivePaymentChoice;

    try {
      const orderNumber = await createAppCafeOrder({
        bookingId: activeBooking?.id ?? null,
        customerId,
        customerName: customerName || activeBooking?.customer_name || 'عميل كارز',
        customerPhone: customerPhone || activeBooking?.customer_phone || '',
        carInfo: activeBooking?.car_info || '',
        items: selectedOrderItems,
        notes: tableNote,
        totalAmount,
        paymentOption,
        paymentMethod,
      });

      onClearCart();
      setTableNote('');
      setPaymentChoice('cash');
      onCloseCheckout();
      onOrderPlaced(orderNumber);
    } catch (err) {
      console.error('[Carz Cafe] Standalone order error:', err);
      setError({
        ar: 'معرفناش نبعت طلبك دلوقتي، جرب تاني',
        en: 'Could not place your order — please try again',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header Banner */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/45 text-amber-300 flex items-center justify-center shrink-0">
            <Coffee className="w-5 h-5" />
          </div>
          <BilingualLabel
            ar="كافيه كارز"
            en="Carz Lounge Cafe"
            size="lg"
            arClassName="text-amber-100"
          />
        </div>
        <span className="ltr-num shrink-0 rounded-xl bg-[#1A1410] border border-amber-500/35 px-3 py-1.5 text-[11.5px] font-black text-amber-300">
          {availableItems.length} Items
        </span>
      </div>

      {/* Live Cafe Order Tracker (Today's Active & Completed Orders) */}
      {todayOrders.length > 0 && (
        <section
          id="customer-cafe-live-tracker"
          className="rounded-2xl bg-[#181410] border border-amber-500/40 overflow-hidden"
        >
          <button
            type="button"
            onClick={() => setOrdersExpanded((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Coffee className="w-4 h-4 text-amber-400 shrink-0" />
              <BilingualLabel
                ar="طلباتك اليوم في الكافيه"
                en="Your Cafe Orders Today"
                size="sm"
                arClassName="text-amber-200"
              />
              {activeOrdersCount > 0 && (
                <span className="ltr-num rounded-full bg-amber-400 text-[#140E0A] px-2 py-0.5 text-[10px] font-black shrink-0">
                  {activeOrdersCount} نشط
                </span>
              )}
            </div>
            {ordersExpanded ? (
              <ChevronUp className="w-4 h-4 text-amber-300 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-amber-300 shrink-0" />
            )}
          </button>

          {ordersExpanded && (
            <div className="px-4 pb-4 flex flex-col gap-2.5 border-t border-amber-500/20 pt-3">
              {todayOrders.map((order) => {
                const meta = getOrderStatusMeta(order.status);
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
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-extrabold ${meta.className}`}
                      >
                        <StatusIcon className="w-3 h-3" />
                        {meta.ar} • {meta.en}
                      </span>
                    </div>

                    {/* Progress Steps: Pending -> Preparing -> Completed */}
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { key: 'pending', label: 'قيد الانتظار', step: 1, color: 'bg-amber-400' },
                        { key: 'preparing', label: 'جاري التحضير', step: 2, color: 'bg-[#38BDF8]' },
                        { key: 'delivered', label: 'تم التسليم', step: 4, color: 'bg-[#10B981]' },
                      ].map((s) => {
                        const reached = meta.step >= s.step;
                        return (
                          <div key={s.key} className="flex flex-col gap-1">
                            <div
                              className={`h-1.5 rounded-full transition-all ${
                                reached ? s.color : 'bg-[#263042]'
                              }`}
                            />
                            <span
                              className={`text-[9.5px] font-bold text-center ${
                                reached ? 'text-white' : 'text-[#64748B]'
                              }`}
                            >
                              {s.label}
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
                      <p className="text-[11.5px] text-amber-200/80">
                        ملاحظة / ترابيزة: {order.notes}
                      </p>
                    )}

                    <div className="flex items-center justify-between text-[11.5px] pt-1 border-t border-[#263042]/70">
                      <span className="text-[#94A3B8] font-semibold">
                        {formatPaymentLabel(order)}
                      </span>
                      <span className="ltr-num font-black text-amber-300">
                        {order.totalAmount} EGP
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar slot-scroll-strip -mx-4 px-4 pb-1">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`shrink-0 rounded-full px-3.5 py-2 border text-[12px] font-extrabold transition-colors cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-amber-400 border-amber-400 text-[#140E0A]'
              : 'bg-[#141923] border-[#263042] text-[#E2E8F0] hover:border-amber-500/40'
          }`}
        >
          الكل • All{' '}
          <span className="ltr-num opacity-80">({availableItems.length})</span>
        </button>

        {CAFE_CATEGORIES.map((cat) => {
          const count = categoryCounts[cat.id];
          const isSelected = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`shrink-0 rounded-full px-3.5 py-2 border text-[12px] font-extrabold transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-amber-400 border-amber-400 text-[#140E0A]'
                  : 'bg-[#141923] border-[#263042] text-[#E2E8F0] hover:border-amber-500/40'
              }`}
            >
              {cat.ar} • <span dir="ltr">{cat.en}</span>{' '}
              <span className="ltr-num opacity-80">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Live Menu Items List */}
      {menuLoading ? (
        <div className="carz-card rounded-2xl p-10 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
        </div>
      ) : availableItems.length === 0 ? (
        <div className="carz-card rounded-2xl p-8 text-center flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-300 flex items-center justify-center">
            <Coffee className="w-6 h-6" />
          </div>
          <BilingualLabel
            ar="المنيو غير متاح حالياً"
            en="Cafe menu is empty right now — check back soon"
            size="sm"
            align="center"
          />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="carz-card rounded-2xl p-6 text-center">
          <BilingualLabel
            ar="لا توجد أصناف في هذا القسم حالياً"
            en="No items available in this category"
            size="sm"
            align="center"
          />
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filteredItems.map((item) => {
            const qty = quantities[item.id] ?? 0;
            const catMeta = CAFE_CATEGORIES.find((c) => c.id === item.category);
            return (
              <div
                key={item.id}
                className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 transition-all ${
                  qty > 0
                    ? 'bg-[#1D1712] border-amber-400/65 shadow-[0_6px_20px_-10px_rgba(245,158,11,0.45)]'
                    : 'bg-[#141923] border-[#263042]'
                }`}
              >
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[15px] font-extrabold text-white leading-snug">
                      {item.name}
                    </span>
                    {item.badgeText && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/20 border border-amber-400/45 px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                        <Sparkles className="w-2.5 h-2.5" />
                        {item.badgeText}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="ltr-num text-[14px] font-black text-amber-300">
                      {item.price} EGP
                    </span>
                    <span className="rounded-md bg-[#10B981]/15 border border-[#10B981]/35 px-1.5 py-0.5 text-[10px] font-bold text-[#10B981]">
                      متاح • Available
                    </span>
                    {selectedCategory === 'all' && catMeta && (
                      <span className="text-[10.5px] font-semibold text-[#94A3B8]">
                        {catMeta.ar}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {qty > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        aria-label={`Remove ${item.name}`}
                        className="w-9 h-9 rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-amber-400/50 text-white flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="ltr-num min-w-[22px] text-center text-[15px] font-black text-white">
                        {qty}
                      </span>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.id, 1)}
                    aria-label={`Add ${item.name}`}
                    className="w-9 h-9 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#140E0A] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4 stroke-[2.7]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Order Confirmation Modal / Drawer */}
      {checkoutOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => !submitting && onCloseCheckout()}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Confirm Cafe Order"
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[88dvh] rounded-t-3xl sm:rounded-3xl bg-[#141923] border border-amber-500/45 flex flex-col overflow-hidden shadow-2xl"
            >
              {/* Modal Header */}
              <div className="shrink-0 px-5 py-4 border-b border-[#263042] flex items-center justify-between gap-3 bg-[#1A1410]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/45 text-amber-300 flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <BilingualLabel
                    ar="مراجعة وتأكيد الطلب"
                    en="Review & Place Order"
                    size="md"
                    arClassName="text-amber-100"
                  />
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onCloseCheckout}
                  aria-label="Close checkout"
                  className="w-9 h-9 rounded-xl bg-[#0B0E14] border border-[#263042] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Cart Summary + Seat/Note + Payment Method */}
              <div className="flex-1 min-h-0 app-scroll px-5 py-4 flex flex-col gap-4">
                {/* Active Wash Link Status Pill */}
                {activeBooking ? (
                  <div className="rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/35 px-3 py-2 text-[11.5px] font-bold text-[#38BDF8] flex items-center justify-between gap-2">
                    <span>مرتبط بغسلة عربيتك الحالية</span>
                    <span className="ltr-num font-black">{activeBooking.ticket_code}</span>
                  </div>
                ) : (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-3 py-2 text-[11.5px] font-bold text-amber-200">
                    طلب كافيه مباشر • Standalone Lounge Order
                  </div>
                )}

                {/* Selected Items */}
                <div className="flex flex-col gap-2">
                  {selectedOrderItems.map((item) => (
                    <div
                      key={item.menuItemId}
                      className="rounded-xl bg-[#0E131C] border border-[#263042] px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-extrabold text-white truncate">
                          {item.name}
                        </p>
                        <p className="ltr-num text-[12px] font-bold text-amber-300">
                          {item.price * item.quantity} EGP
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.menuItemId, -1)}
                          aria-label={`Decrease ${item.name}`}
                          className="w-8 h-8 rounded-lg bg-[#141923] border border-[#263042] text-white flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="ltr-num min-w-[20px] text-center text-[14px] font-black text-white">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.menuItemId, 1)}
                          aria-label={`Increase ${item.name}`}
                          className="w-8 h-8 rounded-lg bg-amber-400 text-[#140E0A] flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[2.6]" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Seat / Table or Special Note */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="standalone-cafe-note">
                    <BilingualLabel
                      ar="رقم الترابيزة أو ملاحظات - اختياري"
                      en="Seat / Table or Special Note (Optional)"
                      size="xs"
                    />
                  </label>
                  <input
                    id="standalone-cafe-note"
                    type="text"
                    value={tableNote}
                    onChange={(e) => setTableNote(e.target.value)}
                    placeholder="مثال: ترابيزة 3، سكر مظبوط / Table 3, medium sugar"
                    maxLength={120}
                    className="carz-input rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
                  />
                </div>

                {/* Payment Method Selection */}
                <div className="flex flex-col gap-2">
                  <BilingualLabel ar="طريقة الدفع" en="Payment Method" size="xs" />
                  <div
                    className={`grid gap-2 ${canLinkWashBill ? 'grid-cols-3' : 'grid-cols-2'}`}
                  >
                    <button
                      type="button"
                      onClick={() => setPaymentChoice('cash')}
                      className={`rounded-xl p-3 border flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        effectivePaymentChoice === 'cash'
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8]'
                      }`}
                    >
                      <Banknote className="w-4 h-4" />
                      <BilingualLabel
                        ar="كاش"
                        en="Cash"
                        size="xs"
                        align="center"
                        arClassName={
                          effectivePaymentChoice === 'cash' ? 'text-amber-200' : 'text-white'
                        }
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentChoice('instapay')}
                      className={`rounded-xl p-3 border flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        effectivePaymentChoice === 'instapay'
                          ? 'bg-purple-500/20 border-purple-400 text-purple-200'
                          : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8]'
                      }`}
                    >
                      <Smartphone className="w-4 h-4" />
                      <BilingualLabel
                        ar="إنستاباي"
                        en="InstaPay"
                        size="xs"
                        align="center"
                        arClassName={
                          effectivePaymentChoice === 'instapay'
                            ? 'text-purple-200'
                            : 'text-white'
                        }
                      />
                    </button>

                    {canLinkWashBill && (
                      <button
                        type="button"
                        onClick={() => setPaymentChoice('wash_bill')}
                        className={`rounded-xl p-3 border flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          effectivePaymentChoice === 'wash_bill'
                            ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-[#38BDF8]'
                            : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8]'
                        }`}
                      >
                        <Receipt className="w-4 h-4" />
                        <BilingualLabel
                          ar="على الغسلة"
                          en="Wash Bill"
                          size="xs"
                          align="center"
                          arClassName={
                            effectivePaymentChoice === 'wash_bill'
                              ? 'text-[#38BDF8]'
                              : 'text-white'
                          }
                        />
                      </button>
                    )}
                  </div>

                  {effectivePaymentChoice === 'instapay' && (
                    <a
                      href={INSTAPAY_PAYMENT_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/45 px-3.5 py-2.5 flex items-center justify-center gap-2 text-[12.5px] font-extrabold text-purple-200 transition-colors"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" />
                      <span>افتح إنستاباي للدفع • Open InstaPay</span>
                    </a>
                  )}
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
                    />
                  </div>
                )}
              </div>

              {/* Pinned Checkout Footer */}
              <div className="shrink-0 px-5 py-4 border-t border-[#263042] bg-[#141923] pb-[max(1rem,env(safe-area-inset-bottom))]">
                <button
                  id="standalone-cafe-submit-btn"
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

interface CafeCartBarProps {
  itemCount: number;
  totalAmount: number;
  onOpenCheckout: () => void;
}

export function CafeCartBar({
  itemCount,
  totalAmount,
  onOpenCheckout,
}: CafeCartBarProps) {
  return (
    <button
      id="cafe-floating-cart-bar"
      type="button"
      onClick={onOpenCheckout}
      className="w-full rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-[#140E0A] py-3 px-4 flex items-center justify-between gap-3 shadow-[0_8px_24px_-8px_rgba(245,158,11,0.65)] transition-all cursor-pointer"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="ltr-num min-w-[26px] h-[26px] px-1.5 rounded-lg bg-[#140E0A] text-amber-300 text-[13px] font-black flex items-center justify-center shrink-0">
          {itemCount}
        </span>
        <span className="flex flex-col items-start text-start leading-tight min-w-0">
          <span className="text-[14px] font-black truncate">تأكيد الطلب</span>
          <span dir="ltr" className="text-[10.5px] font-bold opacity-80 truncate">
            Review &amp; Order
          </span>
        </span>
      </div>
      <span className="ltr-num text-[16px] font-black shrink-0">
        {totalAmount} EGP
      </span>
    </button>
  );
}
