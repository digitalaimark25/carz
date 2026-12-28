import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Banknote,
  Car,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  Loader2,
  LogOut,
  Minus,
  Plus,
  Receipt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
  Wallet,
  X,
} from 'lucide-react';
import { BilingualLabel } from '../components/BilingualLabel';
import { useAuth } from '../context/useAuth';
import {
  CAFE_CATEGORIES,
  createPosCafeOrder,
  updateCafeOrderStatus,
  useCafeMenu,
  useCafeOrders,
  type PosReceiptSnapshot,
} from '../hooks/useCafe';
import type { CafeCategory, CafeOrderItem, PaymentMethod } from '../types';

const PAYMENT_METHOD_OPTIONS: Array<{
  id: PaymentMethod;
  ar: string;
  en: string;
  icon: typeof Banknote;
}> = [
  { id: 'cash', ar: 'كاش', en: 'Cash', icon: Banknote },
  { id: 'instapay', ar: 'إنستاباي', en: 'InstaPay', icon: Smartphone },
  { id: 'vodafone_cash', ar: 'فودافون كاش', en: 'Vodafone', icon: Wallet },
];

function paymentMethodLabel(method?: PaymentMethod | null): string {
  if (method === 'instapay') return 'إنستاباي • InstaPay';
  if (method === 'vodafone_cash') return 'فودافون كاش • Vodafone Cash';
  return 'كاش • Cash';
}

export function CafeStaffDashboard() {
  const { profile, signOut } = useAuth();
  const { availableItems, loading: menuLoading } = useCafeMenu(true);
  const { activeOrders, todaySalesEgp, loading: ordersLoading } = useCafeOrders(true);

  const staffActor = profile
    ? {
        id: profile.phone || profile.uid,
        name: profile.full_name || 'موظف الكافيه',
      }
    : undefined;

  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  // Panel B: Quick Counter POS Cashier state
  const [posCategory, setPosCategory] = useState<'all' | CafeCategory>('all');
  const [cart, setCart] = useState<CafeOrderItem[]>([]);
  const [posNotes, setPosNotes] = useState('');
  const [posCustomerName, setPosCustomerName] = useState('');
  const [posPaymentMethod, setPosPaymentMethod] = useState<PaymentMethod>('cash');
  const [posSubmitting, setPosSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<PosReceiptSnapshot | null>(null);

  const filteredPosItems = useMemo(() => {
    if (posCategory === 'all') return availableItems;
    return availableItems.filter((item) => item.category === posCategory);
  }, [availableItems, posCategory]);

  const cartQtyMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cart) {
      map[item.menuItemId] = item.quantity;
    }
    return map;
  }, [cart]);

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  const addItemToCart = (menuItemId: string, name: string, price: number) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.menuItemId === menuItemId);
      if (existing) {
        return prev.map((i) =>
          i.menuItemId === menuItemId ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { menuItemId, name, price, quantity: 1 }];
    });
  };

  const adjustCartQty = (menuItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.menuItemId === menuItemId ? { ...i, quantity: i.quantity + delta } : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const removeCartItem = (menuItemId: string) => {
    setCart((prev) => prev.filter((i) => i.menuItemId !== menuItemId));
  };

  const handleConfirmPosOrder = async () => {
    if (cart.length === 0) return;
    setPosSubmitting(true);
    try {
      const createdReceipt = await createPosCafeOrder({
        customerName: posCustomerName,
        items: cart,
        notes: posNotes,
        totalAmount: cartTotal,
        paymentMethod: posPaymentMethod,
        staff: staffActor,
      });
      setReceipt(createdReceipt);
    } catch (err) {
      console.error('[Carz Cafe POS] Confirm order error:', err);
    } finally {
      setPosSubmitting(false);
    }
  };

  const handleNewPosOrder = () => {
    setReceipt(null);
    setCart([]);
    setPosNotes('');
    setPosCustomerName('');
    setPosPaymentMethod('cash');
  };

  const handleOrderStatusChange = async (
    orderId: string,
    status: 'preparing' | 'delivered'
  ) => {
    setBusyOrderId(orderId);
    try {
      await updateCafeOrderStatus(orderId, status, staffActor);
    } catch (err) {
      console.error('[Carz Cafe] Status update error:', err);
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="app-viewport bg-[#0B0E14] text-white flex flex-col overflow-hidden">
      {/* Cafe Staff Header + Today's Cafe Sales Summary Bar */}
      <header className="shrink-0 z-30 bg-[#0B0E14] border-b border-[#263042] pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="Carz"
              className="h-[38px] w-auto object-contain select-none shrink-0"
            />
            <div className="h-6 w-px bg-[#263042] shrink-0" />
            <div className="min-w-0">
              <h1 className="text-[15px] sm:text-[16px] font-extrabold text-amber-200 leading-tight truncate flex items-center gap-1.5">
                <Coffee className="w-4 h-4 text-amber-400 shrink-0" />
                <span>كافيه كارز • Carz Cafe</span>
              </h1>
              <p dir="ltr" className="text-[10.5px] font-medium text-[#94A3B8] truncate">
                Live Orders &amp; Counter POS Cashier
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Today's Cafe Sales Pill */}
            <div className="rounded-xl bg-[#10221D] border border-[#10B981]/45 px-3 py-1.5 flex items-center gap-2">
              <Banknote className="w-4 h-4 text-[#10B981] shrink-0" />
              <div className="flex flex-col leading-none">
                <span className="text-[10px] font-bold text-[#10B981]">
                  مبيعات اليوم • Today
                </span>
                <span className="ltr-num text-[14px] font-black text-white mt-0.5">
                  {todaySalesEgp.toLocaleString('en-US')} EGP
                </span>
              </div>
            </div>

            <button
              id="cafe-staff-logout-btn"
              type="button"
              onClick={() => void signOut()}
              className="rounded-xl bg-[#141923] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 px-3 py-2 flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="text-[12px] font-bold text-white hidden sm:inline">خروج</span>
            </button>
          </div>
        </div>
      </header>

      {/* Single-Page Split-Screen Workspace */}
      <main className="flex-1 min-h-0 app-scroll">
        <div className="max-w-7xl w-full mx-auto px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* PANEL A — Live Orders Queue (App + POS Orders) */}
          <section className="lg:col-span-5 flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/35 text-[#38BDF8] flex items-center justify-center">
                  <ChefHat className="w-5 h-5" />
                </div>
                <BilingualLabel
                  ar="الطلبات الحالية وطلبات التطبيق"
                  en="Live Orders Queue"
                  size="md"
                />
              </div>
              <span className="ltr-num rounded-full bg-[#141923] border border-[#263042] px-2.5 py-1 text-[12px] font-black text-amber-300">
                {activeOrders.length}
              </span>
            </div>

            {ordersLoading ? (
              <div className="carz-card rounded-2xl p-10 flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
              </div>
            ) : activeOrders.length === 0 ? (
              <div className="carz-card rounded-2xl p-8 text-center flex flex-col items-center gap-2.5">
                <Coffee className="w-8 h-8 text-[#94A3B8]/50" />
                <BilingualLabel
                  ar="مفيش طلبات قيد التحضير دلوقتي"
                  en="No Active Drink Orders"
                  size="sm"
                  align="center"
                />
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {activeOrders.map((order) => {
                  const isBusy = busyOrderId === order.id;
                  const isApp = order.orderSource === 'app';
                  const isPreparing = order.status === 'preparing';

                  return (
                    <article
                      key={order.id}
                      className={`rounded-2xl p-4 border flex flex-col gap-3 transition-all ${
                        isPreparing
                          ? 'bg-[#131C2B] border-[#38BDF8]/50'
                          : 'bg-[#1D1610] border-amber-500/50'
                      }`}
                    >
                      {/* Top row: Order Number + Origin Badge + Total */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="ltr-num text-[16px] font-black text-white">
                            {order.orderNumber}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                              isApp
                                ? 'bg-[#38BDF8]/15 border-[#38BDF8]/40 text-[#38BDF8]'
                                : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                            }`}
                          >
                            {isApp ? (
                              <>
                                <Smartphone className="w-3 h-3" />
                                تطبيق • App Order
                              </>
                            ) : (
                              <>
                                <Store className="w-3 h-3" />
                                كاشير • POS
                              </>
                            )}
                          </span>
                        </div>

                        <span className="ltr-num text-[17px] font-black text-amber-300">
                          {order.totalAmount} EGP
                        </span>
                      </div>

                      {/* Customer & Car Info */}
                      <div className="flex items-center justify-between gap-2 flex-wrap text-[12.5px]">
                        <span className="font-extrabold text-white">
                          {order.customerName}
                        </span>
                        {isApp && order.carInfo && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#0B0E14] border border-[#263042] px-2 py-0.5 text-[11.5px] font-semibold text-[#CBD5E1]">
                            <Car className="w-3.5 h-3.5 text-[#38BDF8]" />
                            {order.carInfo}
                          </span>
                        )}
                      </div>

                      {/* Ordered Items */}
                      <div className="rounded-xl bg-[#0B0E14]/90 border border-[#263042] p-2.5 flex flex-col gap-1.5">
                        {order.items.map((item, idx) => (
                          <div
                            key={`${item.menuItemId}-${idx}`}
                            className="flex items-center justify-between text-[13px]"
                          >
                            <span className="font-bold text-white">
                              <span className="ltr-num text-amber-300 font-black">
                                {item.quantity}×
                              </span>{' '}
                              {item.name}
                            </span>
                            <span className="ltr-num text-[12px] text-[#94A3B8] font-bold">
                              {item.price * item.quantity} EGP
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Prep Notes + Payment Info */}
                      {order.notes && (
                        <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 text-[12px] font-semibold text-amber-200">
                          ملاحظة: {order.notes}
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[11.5px] text-[#94A3B8]">
                        <span>
                          {isApp
                            ? order.paymentOption === 'add_to_wash_bill'
                              ? 'على حساب الغسلة • Wash Bill'
                              : order.paymentMethod === 'instapay' ||
                                  order.paymentMethod === 'vodafone_cash'
                                ? paymentMethodLabel(order.paymentMethod)
                                : 'كاش في الاستراحة • Cash in Lounge'
                            : paymentMethodLabel(order.paymentMethod)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-white/80">
                          <Clock className="w-3 h-3" />
                          {isPreparing ? 'جاري التحضير' : 'طلب جديد'}
                        </span>
                      </div>

                      {/* 1-Tap Action Buttons */}
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        {!isPreparing ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleOrderStatusChange(order.id, 'preparing')
                            }
                            className="rounded-xl bg-[#38BDF8]/20 hover:bg-[#38BDF8]/30 border border-[#38BDF8]/55 text-[#38BDF8] py-2.5 px-3 text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            {isBusy ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <ChefHat className="w-4 h-4" />
                            )}
                            جاري التحضير
                          </button>
                        ) : (
                          <div className="rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 text-[#38BDF8] py-2.5 px-3 text-[12px] font-bold flex items-center justify-center gap-1.5">
                            <ChefHat className="w-4 h-4" />
                            قيد التحضير...
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleOrderStatusChange(order.id, 'delivered')
                          }
                          className="rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#051812] py-2.5 px-3 text-[12.5px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          {isBusy ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4" />
                          )}
                          تم التسليم
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* PANEL B — Quick Counter POS Cashier */}
          <section className="lg:col-span-7 flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <BilingualLabel
                ar="كاشير الكافيه / طلب مباشر"
                en="Quick Counter POS Cashier"
                size="md"
              />
            </div>

            {/* Category Filter Pills for POS Grid */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar slot-scroll-strip">
              <button
                type="button"
                onClick={() => setPosCategory('all')}
                className={`shrink-0 rounded-xl px-3.5 py-2 border text-[12px] font-bold cursor-pointer ${
                  posCategory === 'all'
                    ? 'bg-amber-400 border-amber-400 text-[#140E0A]'
                    : 'bg-[#141923] border-[#263042] text-[#94A3B8] hover:text-white'
                }`}
              >
                الكل ({availableItems.length})
              </button>
              {CAFE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setPosCategory(cat.id)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 border text-[12px] font-bold cursor-pointer ${
                    posCategory === cat.id
                      ? 'bg-amber-400 border-amber-400 text-[#140E0A]'
                      : 'bg-[#141923] border-[#263042] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {cat.ar}
                </button>
              ))}
            </div>

            {/* Tap-to-Add Menu Grid */}
            {menuLoading ? (
              <div className="carz-card rounded-2xl p-8 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
              </div>
            ) : filteredPosItems.length === 0 ? (
              <div className="carz-card rounded-2xl p-6 text-center text-[13px] text-[#94A3B8]">
                لا توجد أصناف متاحة في المنيو حالياً — اطلب من المالك إضافة الأصناف.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {filteredPosItems.map((item) => {
                  const inCartQty = cartQtyMap[item.id] ?? 0;
                  const catLabel =
                    CAFE_CATEGORIES.find((c) => c.id === item.category)?.ar ?? '';

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => addItemToCart(item.id, item.name, item.price)}
                      className={`relative rounded-2xl p-3.5 border text-start flex flex-col justify-between gap-2 transition-all active:scale-[0.98] cursor-pointer ${
                        inCartQty > 0
                          ? 'bg-[#211A12] border-amber-400 shadow-[0_0_16px_-6px_rgba(245,158,11,0.55)]'
                          : 'carz-card hover:border-amber-400/50'
                      }`}
                    >
                      {inCartQty > 0 && (
                        <span className="ltr-num absolute top-2 left-2 min-w-[22px] h-[22px] px-1.5 rounded-full bg-amber-400 text-[#140E0A] text-[11px] font-black flex items-center justify-center">
                          {inCartQty}
                        </span>
                      )}

                      <div className="flex flex-col gap-1">
                        <span className="text-[14px] font-extrabold text-white leading-snug line-clamp-2">
                          {item.name}
                        </span>
                        <span className="text-[10.5px] font-semibold text-[#94A3B8]">
                          {catLabel}
                        </span>
                        {item.badgeText && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-300">
                            <Sparkles className="w-2.5 h-2.5" />
                            {item.badgeText}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="ltr-num text-[15px] font-black text-amber-300">
                          {item.price} EGP
                        </span>
                        <Plus className="w-4 h-4 text-amber-300" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Active POS Cart Card */}
            <div className="carz-card rounded-2xl p-4 sm:p-5 border-amber-500/35 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <BilingualLabel ar="سلة الكاشير" en="Active POS Cart" size="sm" />
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="text-[11.5px] font-bold text-red-400 hover:underline cursor-pointer"
                  >
                    مسح السلة
                  </button>
                )}
              </div>

              {cart.length === 0 ? (
                <p className="text-[12.5px] text-[#94A3B8] py-2 text-center">
                  اضغط على أي صنف من المنيو بالأعلى لإضافته للطلب
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {cart.map((item) => (
                    <div
                      key={item.menuItemId}
                      className="rounded-xl bg-[#0B0E14] border border-[#263042] px-3 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="text-[13.5px] font-extrabold text-white block truncate">
                          {item.name}
                        </span>
                        <span className="ltr-num text-[11.5px] text-[#94A3B8]">
                          {item.price} × {item.quantity} ={' '}
                          <strong className="text-amber-300">
                            {item.price * item.quantity} EGP
                          </strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => adjustCartQty(item.menuItemId, -1)}
                          className="w-7 h-7 rounded-lg bg-[#141923] border border-[#263042] text-white flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="ltr-num min-w-[20px] text-center text-[13px] font-black text-white">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustCartQty(item.menuItemId, 1)}
                          className="w-7 h-7 rounded-lg bg-amber-400 text-[#140E0A] flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[2.6]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCartItem(item.menuItemId)}
                          aria-label={`Remove ${item.name}`}
                          className="w-7 h-7 rounded-lg bg-[#141923] border border-[#263042] hover:border-red-500/60 text-[#94A3B8] hover:text-red-400 flex items-center justify-center cursor-pointer mr-1"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Customer Name / Label + Prep Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  id="pos-customer-name-input"
                  type="text"
                  value={posCustomerName}
                  onChange={(e) => setPosCustomerName(e.target.value)}
                  placeholder="اسم العميل أو رقم الطاولة (اختياري)"
                  className="carz-input rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
                />
                <input
                  id="pos-notes-input"
                  type="text"
                  value={posNotes}
                  onChange={(e) => setPosNotes(e.target.value)}
                  placeholder="ملاحظة تحضير (مثال: سكر زيادة)"
                  className="carz-input rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
                />
              </div>

              {/* Payment Method Selector */}
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_METHOD_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = posPaymentMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPosPaymentMethod(opt.id)}
                      className={`rounded-xl py-2.5 px-2 border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#10B981]/15 border-[#10B981] text-[#10B981]'
                          : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <BilingualLabel
                        ar={opt.ar}
                        en={opt.en}
                        size="xs"
                        align="center"
                        arClassName={active ? 'text-[#10B981]' : 'text-white'}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Live Total Due + Confirm & Issue Receipt CTA */}
              <div className="rounded-xl bg-[#0B0E14] border border-[#263042] px-4 py-3 flex items-center justify-between">
                <BilingualLabel ar="الإجمالي المستحق" en="Total Due" size="sm" />
                <span className="ltr-num text-[24px] font-black text-amber-300">
                  {cartTotal.toLocaleString('en-US')}{' '}
                  <span className="text-[13px] text-[#94A3B8]">EGP</span>
                </span>
              </div>

              <button
                id="pos-confirm-receipt-btn"
                type="button"
                disabled={cart.length === 0 || posSubmitting}
                onClick={() => void handleConfirmPosOrder()}
                className="w-full rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 disabled:cursor-not-allowed text-[#140E0A] py-3.5 px-4 flex items-center justify-center gap-2 font-black text-[15px] transition-all cursor-pointer"
              >
                {posSubmitting ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Receipt className="w-5 h-5" />
                )}
                <span>تأكيد الطلب وإصدار الإيصال • Confirm &amp; Issue Receipt</span>
              </button>
            </div>
          </section>
        </div>
      </main>

      {/* Digital Receipt Summary Modal (Portaled to document.body) */}
      {receipt &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Digital Cafe Receipt"
              className="w-full max-w-md max-h-[88dvh] rounded-3xl bg-[#141923] border border-amber-400/55 flex flex-col overflow-hidden shadow-2xl"
            >
              {/* Receipt Header */}
              <div className="shrink-0 px-5 py-4 bg-[#1C1510] border-b border-dashed border-amber-500/40 text-center flex flex-col items-center gap-1.5">
                <img
                  src="/logo.png"
                  alt="Carz Cafe"
                  className="h-10 w-auto object-contain"
                />
                <BilingualLabel
                  ar="إيصال كافيه كارز"
                  en="Carz Cafe Digital Receipt"
                  size="md"
                  align="center"
                  arClassName="text-amber-200"
                />
                <span className="ltr-num text-[20px] font-black text-white">
                  {receipt.orderNumber}
                </span>
              </div>

              {/* Receipt Body */}
              <div className="flex-1 min-h-0 app-scroll px-5 py-4 flex flex-col gap-3.5">
                <div className="grid grid-cols-2 gap-2 text-[12.5px] rounded-xl bg-[#0B0E14] border border-[#263042] p-3">
                  <div>
                    <span className="text-[#94A3B8] block text-[11px]">العميل / Customer</span>
                    <span className="font-extrabold text-white">{receipt.customerName}</span>
                  </div>
                  <div className="text-end">
                    <span className="text-[#94A3B8] block text-[11px]">الوقت / Time</span>
                    <span className="ltr-num font-bold text-white">
                      {receipt.issuedAt.toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>

                {/* Itemized List */}
                <div className="flex flex-col gap-2 border-y border-dashed border-[#263042] py-3">
                  {receipt.items.map((item, idx) => (
                    <div
                      key={`${item.menuItemId}-${idx}`}
                      className="flex items-center justify-between text-[13.5px]"
                    >
                      <span className="font-bold text-white">
                        <span className="ltr-num text-amber-300 font-black">
                          {item.quantity}×
                        </span>{' '}
                        {item.name}
                      </span>
                      <span className="ltr-num font-bold text-white">
                        {(item.price * item.quantity).toLocaleString('en-US')} EGP
                      </span>
                    </div>
                  ))}
                </div>

                {receipt.notes && (
                  <p className="text-[12px] text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">
                    ملاحظة: {receipt.notes}
                  </p>
                )}

                <div className="flex items-center justify-between text-[12.5px] text-[#94A3B8]">
                  <span>طريقة الدفع / Payment</span>
                  <span className="font-bold text-white">
                    {paymentMethodLabel(receipt.paymentMethod)}
                  </span>
                </div>

                <div className="rounded-xl bg-[#10221D] border border-[#10B981]/45 px-4 py-3 flex items-center justify-between">
                  <BilingualLabel
                    ar="الإجمالي النهائي"
                    en="Final Total"
                    size="sm"
                    arClassName="text-[#10B981]"
                  />
                  <span className="ltr-num text-[22px] font-black text-white">
                    {receipt.totalAmount.toLocaleString('en-US')} EGP
                  </span>
                </div>
              </div>

              {/* Pinned New Order CTA */}
              <div className="shrink-0 px-5 py-4 border-t border-[#263042] bg-[#141923]">
                <button
                  id="pos-receipt-new-order-btn"
                  type="button"
                  onClick={handleNewPosOrder}
                  className="w-full rounded-2xl bg-amber-400 hover:bg-amber-300 text-[#140E0A] py-3.5 px-4 font-black text-[15px] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-5 h-5 stroke-[2.6]" />
                  <span>طلب جديد • New Order</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
