import { useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Banknote,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Droplets,
  Footprints,
  Gift,
  Loader2,
  MessageSquareText,
  Phone,
  Play,
  Plus,
  Smartphone,
  Sparkles,
  Tag,
  User,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import { useAuth } from '../../context/useAuth';
import {
  completeBookingTransaction,
  confirmBookingPayment,
  createBooking,
  updateBookingStatus,
} from '../../hooks/useBookings';
import { formatPhoneDisplay, sanitizePhone } from '../../lib/phoneAuth';
import { formatSlotDateBadge } from '../../lib/storeInfo';
import type {
  Booking,
  BookingSource,
  BookingStatus,
  StaffActor,
  WashService,
} from '../../types';

type QueueFilter = 'all' | 'waiting' | 'washing' | 'ready';

const STATUS_BADGE: Record<
  'waiting' | 'washing' | 'ready',
  { ar: string; en: string; className: string }
> = {
  waiting: {
    ar: 'في الدور',
    en: 'Waiting',
    className: 'bg-amber-500/15 text-amber-400 border-amber-500/40',
  },
  washing: {
    ar: 'بتتغسل دلوقتي',
    en: 'Washing Now',
    className: 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/45',
  },
  ready: {
    ar: 'جاهزة للاستلام',
    en: 'Ready',
    className: 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/45',
  },
};

const SOURCE_BADGE: Record<
  BookingSource,
  { ar: string; en: string; icon: typeof Footprints; className: string }
> = {
  online_booking: {
    ar: 'حجز أونلاين',
    en: 'Online',
    icon: Smartphone,
    className: 'bg-[#38BDF8]/10 text-[#38BDF8] border-[#38BDF8]/30',
  },
  walk_in: {
    ar: 'عميل مباشر',
    en: 'Walk-in',
    icon: Footprints,
    className: 'bg-[#1A2233] text-[#CBD5E1] border-[#2D3B52]',
  },
  service_center: {
    ar: 'مركز الصيانة',
    en: 'Service Center',
    icon: Wrench,
    className: 'bg-amber-500/12 text-amber-300 border-amber-500/35',
  },
};

interface CounterQueueViewProps {
  activeQueue: Booking[];
  waitingCount: number;
  washingCount: number;
  completedTodayCount: number;
  loading: boolean;
  mainServices: WashService[];
  addonServices: WashService[];
}

export function CounterQueueView({
  activeQueue,
  waitingCount,
  washingCount,
  completedTodayCount,
  loading,
  mainServices,
  addonServices,
}: CounterQueueViewProps) {
  const { profile } = useAuth();
  const staffActor: StaffActor | undefined = profile
    ? {
        id: profile.phone || profile.uid,
        name: profile.full_name || 'موظف كارز',
      }
    : undefined;

  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [walkInOpen, setWalkInOpen] = useState(false);

  // Quick Walk-In form state
  const [walkInSource, setWalkInSource] = useState<'walk_in' | 'service_center'>('walk_in');
  const [walkInCar, setWalkInCar] = useState('');
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInMainId, setWalkInMainId] = useState('');
  const [walkInAddonIds, setWalkInAddonIds] = useState<string[]>([]);
  const [walkInSubmitting, setWalkInSubmitting] = useState(false);

  const selectedWalkInMain = useMemo(
    () => mainServices.find((s) => s.id === walkInMainId) ?? mainServices[0] ?? null,
    [mainServices, walkInMainId]
  );

  const walkInTotal = useMemo(() => {
    const mainCost = selectedWalkInMain?.price_egp ?? 0;
    const addonsCost = addonServices
      .filter((a) => walkInAddonIds.includes(a.id))
      .reduce((sum, a) => sum + a.price_egp, 0);
    return mainCost + addonsCost;
  }, [selectedWalkInMain, addonServices, walkInAddonIds]);

  const readyCount = useMemo(
    () => activeQueue.filter((b) => b.status === 'ready').length,
    [activeQueue]
  );

  const visibleQueue = useMemo(() => {
    if (queueFilter === 'all') return activeQueue;
    return activeQueue.filter((b) => b.status === queueFilter);
  }, [activeQueue, queueFilter]);

  const handleProgressStatus = async (booking: Booking, nextStatus: BookingStatus) => {
    setBusyBookingId(booking.id);
    try {
      if (nextStatus === 'completed') {
        await completeBookingTransaction(booking, staffActor);
      } else {
        await updateBookingStatus(booking, nextStatus, staffActor);
      }
    } catch (err) {
      console.error('[Carz Counter] Failed updating booking status:', err);
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleWalkInSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedWalkInMain || !walkInCar.trim()) return;

    setWalkInSubmitting(true);
    try {
      const defaultName =
        walkInSource === 'service_center' ? 'مركز الصيانة' : 'عميل مباشر';

      await createBooking({
        userId: null,
        customerName: walkInName.trim() || defaultName,
        customerPhone: sanitizePhone(walkInPhone),
        carInfo: walkInCar.trim(),
        mainService: selectedWalkInMain,
        addons: addonServices.filter((a) => walkInAddonIds.includes(a.id)),
        slotTime: 'Walk-in Now',
        source: walkInSource,
        useFreeWash: false,
      });

      setWalkInSource('walk_in');
      setWalkInCar('');
      setWalkInName('');
      setWalkInPhone('');
      setWalkInAddonIds([]);
      setWalkInOpen(false);
    } catch (err) {
      console.error('[Carz Counter] Failed creating walk-in booking:', err);
    } finally {
      setWalkInSubmitting(false);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-5">
        {/* Top Summary Strip (Waiting / Washing Now / Completed Today) */}
        <section
          aria-label="Live Queue Summary"
          className="grid grid-cols-3 gap-2.5 sm:gap-3.5"
        >
          <div className="carz-card rounded-2xl p-3 sm:p-4 flex flex-col gap-1 border-amber-500/30">
            <span className="ltr-num text-[26px] sm:text-[32px] font-black text-amber-400 leading-none">
              {waitingCount}
            </span>
            <BilingualLabel ar="في الدور" en="Waiting" size="xs" />
          </div>

          <div className="rounded-2xl p-3 sm:p-4 bg-[#131C2B] border border-[#38BDF8]/45 flex flex-col gap-1">
            <span className="ltr-num text-[26px] sm:text-[32px] font-black text-[#38BDF8] leading-none">
              {washingCount}
            </span>
            <BilingualLabel
              ar="بتتغسل"
              en="Washing Now"
              size="xs"
              arClassName="text-[#38BDF8]"
            />
          </div>

          <div className="carz-card rounded-2xl p-3 sm:p-4 flex flex-col gap-1 border-[#10B981]/30">
            <span className="ltr-num text-[26px] sm:text-[32px] font-black text-[#10B981] leading-none">
              {completedTodayCount}
            </span>
            <BilingualLabel ar="خلصت النهاردة" en="Done Today" size="xs" />
          </div>
        </section>

        {/* Primary Action Bar: "+ تسجيل عربية جديدة / Quick Walk-In" + Queue Filters */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            id="counter-walkin-btn"
            type="button"
            onClick={() => setWalkInOpen(true)}
            className="carz-btn-primary w-full sm:w-auto rounded-2xl py-3.5 px-5 flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <Plus className="w-5 h-5 text-white shrink-0 stroke-[2.6]" />
            <BilingualLabel
              ar="تسجيل عربية جديدة"
              en="Quick Walk-In"
              size="md"
              align="start"
              enClassName="text-white/80"
            />
          </button>

          {/* Compact Floor Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar slot-scroll-strip pb-0.5">
            {(
              [
                { id: 'all', ar: 'الكل', en: 'All', count: activeQueue.length },
                { id: 'waiting', ar: 'في الدور', en: 'Waiting', count: waitingCount },
                { id: 'washing', ar: 'بتتغسل', en: 'Washing', count: washingCount },
                { id: 'ready', ar: 'جاهزة', en: 'Ready', count: readyCount },
              ] as const
            ).map((tab) => {
              const active = queueFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setQueueFilter(tab.id)}
                  className={`shrink-0 rounded-xl px-3 py-2 border flex items-center gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1A2233] border-[#38BDF8] text-white'
                      : 'bg-[#141923] border-[#263042] text-[#94A3B8] hover:border-[#36455E]'
                  }`}
                >
                  <BilingualLabel
                    ar={tab.ar}
                    en={tab.en}
                    size="xs"
                    arClassName={active ? 'text-white' : 'text-[#CBD5E1]'}
                  />
                  <span
                    className={`ltr-num text-[12px] font-extrabold rounded-md px-1.5 py-0.5 ${
                      active
                        ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                        : 'bg-[#0B0E14] text-[#94A3B8]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Active Queue List (Sorted Oldest First) */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <BilingualLabel
              ar="طابور المغسلة الحالي"
              en="Active Floor Queue • Oldest First"
              size="md"
            />
            <span className="ltr-num text-[12px] font-bold text-[#38BDF8]">
              {visibleQueue.length} {visibleQueue.length === 1 ? 'Car' : 'Cars'}
            </span>
          </div>

          {loading ? (
            <div className="carz-card rounded-2xl p-10 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
            </div>
          ) : visibleQueue.length === 0 ? (
            <div className="carz-card rounded-2xl p-10 text-center flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-[#0B0E14] border border-[#263042] flex items-center justify-center">
                <Droplets className="w-7 h-7 text-[#38BDF8]" />
              </div>
              <BilingualLabel
                ar="المغسلة فاضية دلوقتي"
                en="No active cars in the queue"
                size="md"
                align="center"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {visibleQueue.map((booking) => {
                const status = booking.status as 'waiting' | 'washing' | 'ready';
                const statusMeta = STATUS_BADGE[status];
                const sourceMeta = SOURCE_BADGE[booking.source] ?? SOURCE_BADGE.walk_in;
                const SourceIcon = sourceMeta.icon;
                const isBusy = busyBookingId === booking.id;

                return (
                  <article
                    key={booking.id}
                    className={`rounded-2xl p-4 border flex flex-col gap-3.5 transition-all ${
                      status === 'washing'
                        ? 'bg-[#131C2B] border-[#38BDF8]/60 shadow-[0_0_24px_-12px_rgba(56,189,248,0.45)]'
                        : status === 'ready'
                          ? 'bg-[#10221D] border-[#10B981]/55 shadow-[0_0_24px_-12px_rgba(16,185,129,0.35)]'
                          : 'carz-card'
                    }`}
                  >
                    {/* LARGEST, BOLDEST BADGE: Car Brand & Color */}
                    <div
                      className={`rounded-xl px-3.5 py-3 border flex items-center justify-between gap-2.5 ${
                        status === 'washing'
                          ? 'bg-[#38BDF8]/15 border-[#38BDF8]/45'
                          : status === 'ready'
                            ? 'bg-[#10B981]/15 border-[#10B981]/45'
                            : 'bg-[#0B0E14] border-[#2D3B52]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            status === 'washing'
                              ? 'bg-[#38BDF8] text-[#0B0E14]'
                              : status === 'ready'
                                ? 'bg-[#10B981] text-[#0B0E14]'
                                : 'bg-[#1A2233] text-[#38BDF8]'
                          }`}
                        >
                          <Car className="w-5 h-5" />
                        </div>
                        <span className="text-[18px] sm:text-[20px] font-black text-white leading-tight truncate">
                          {booking.car_info || 'سيارة غير محددة'}
                        </span>
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-extrabold ${statusMeta.className}`}
                      >
                        {statusMeta.ar}
                      </span>
                    </div>

                    {/* Ticket Code, Source Badge, Slot Date & Time, Price or FREE WASH Badge */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="ltr-num text-[15px] font-black text-white bg-[#0B0E14] border border-[#263042] rounded-lg px-2.5 py-1">
                          {booking.ticket_code}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${sourceMeta.className}`}
                        >
                          <SourceIcon className="w-3 h-3 shrink-0" />
                          <span>{sourceMeta.ar}</span>
                          <span dir="ltr" className="opacity-70 text-[10px]">
                            • {sourceMeta.en}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#0B0E14] border border-[#263042] px-2 py-1 text-[12px] font-bold text-[#38BDF8]">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          {booking.slot_date && booking.slot_time !== 'Walk-in Now' && (
                            <span className="text-white/90">
                              {formatSlotDateBadge(booking.slot_date)} •
                            </span>
                          )}
                          <span className="ltr-num">{booking.slot_time}</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {booking.discount_code && (booking.discount_amount ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 px-2 py-0.5 text-[11px] font-bold text-[#10B981] ltr-num">
                            <Tag className="w-3 h-3" />
                            {booking.discount_code} (-{booking.discount_amount})
                          </span>
                        )}
                        {booking.used_free_wash ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#38BDF8]/18 border border-[#38BDF8] px-2.5 py-1 text-[12px] font-black text-[#38BDF8]">
                            <Gift className="w-3.5 h-3.5" />
                            <span dir="ltr">
                              FREE WASH
                              {booking.total_price > 0 ? ` + ${booking.total_price} EGP` : ''}
                            </span>
                          </span>
                        ) : (
                          <span className="ltr-num text-[17px] font-black text-white">
                            {booking.total_price} EGP
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Customer Name & Phone */}
                    <div className="flex items-center justify-between gap-2 flex-wrap text-[13px] px-0.5">
                      <div className="flex items-center gap-1.5 text-[#E2E8F0] min-w-0">
                        <User className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                        <span className="font-bold truncate">
                          {booking.customer_name || 'عميل مباشر'}
                        </span>
                      </div>

                      {booking.customer_phone && (
                        <a
                          href={`tel:${booking.customer_phone}`}
                          className="inline-flex items-center gap-1.5 text-[#38BDF8] hover:underline shrink-0"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span className="ltr-num font-bold">
                            {formatPhoneDisplay(booking.customer_phone)}
                          </span>
                        </a>
                      )}
                    </div>

                    {/* Selected Service + Add-ons */}
                    <div className="rounded-xl bg-[#0B0E14]/80 border border-[#263042] p-3 flex flex-col gap-2">
                      <BilingualLabel
                        ar={booking.service_name_ar}
                        en={booking.service_name_en}
                        size="sm"
                      />
                      {booking.addons.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {booking.addons.map((addon) => (
                            <span
                              key={addon.id}
                              className="inline-flex items-center gap-1 rounded-md bg-[#38BDF8]/12 border border-[#38BDF8]/30 px-2 py-0.5 text-[11px] font-bold text-[#38BDF8]"
                            >
                              <Sparkles className="w-3 h-3" />
                              {addon.name_ar}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Optional Customer Special Request Banner */}
                    {booking.specialRequest && booking.specialRequest.trim().length > 0 && (
                      <div
                        data-testid={`customer-request-${booking.id}`}
                        className="rounded-xl bg-amber-500/12 border border-amber-400/50 px-3.5 py-2.5 flex items-start gap-2.5"
                      >
                        <MessageSquareText className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex flex-col gap-0.5">
                          <span className="text-[11px] font-black text-amber-300 leading-tight">
                            طلب خاص من العميل •{' '}
                            <span dir="ltr">Customer Request:</span>
                          </span>
                          <p className="text-[12.5px] font-bold text-amber-100 leading-relaxed break-words">
                            {booking.specialRequest}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Single Primary 1-Tap Progression Button + Waiting-Only Red Cancel Icon */}
                    <div className="flex items-center gap-2 pt-0.5">
                      {status === 'waiting' && (
                        <button
                          id={`counter-action-${booking.id}`}
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleProgressStatus(booking, 'washing')}
                          className="flex-1 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] active:scale-[0.985] text-[#0B0E14] py-3 px-4 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                          ) : (
                            <Play className="w-5 h-5 fill-current shrink-0" />
                          )}
                          <span className="inline-flex flex-col items-start text-start">
                            <span className="text-[15px] font-black leading-tight">
                              ابدأ الغسيل
                            </span>
                            <span dir="ltr" className="text-[11px] font-bold opacity-80 leading-tight">
                              Start Wash
                            </span>
                          </span>
                        </button>
                      )}

                      {status === 'washing' && (
                        <button
                          id={`counter-action-${booking.id}`}
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleProgressStatus(booking, 'ready')}
                          className="flex-1 rounded-xl bg-[#10B981] hover:bg-emerald-600 active:scale-[0.985] text-[#0B0E14] py-3 px-4 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-5 h-5 shrink-0 stroke-[2.5]" />
                          )}
                          <span className="inline-flex flex-col items-start text-start">
                            <span className="text-[15px] font-black leading-tight">
                              خلصت وجاهزة
                            </span>
                            <span dir="ltr" className="text-[11px] font-bold opacity-80 leading-tight">
                              Mark Ready
                            </span>
                          </span>
                        </button>
                      )}

                      {status === 'ready' && (
                        <div className="flex-1 flex flex-col gap-2">
                          {/* Payment Status Pill + Cash Collection Action */}
                          {booking.paymentStatus === 'paid' && (
                            <div className="rounded-lg bg-[#10B981]/15 border border-[#10B981]/45 px-3 py-1.5 text-center text-[12px] font-extrabold text-[#10B981]">
                              تم الدفع • Paid (
                              {booking.paymentMethod === 'instapay'
                                ? 'InstaPay'
                                : booking.paymentMethod === 'vodafone_cash'
                                  ? 'Vodafone Cash'
                                  : 'Cash'}
                              )
                            </div>
                          )}

                          {booking.paymentStatus === 'pending_verification' && (
                            <div className="rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/45 px-3 py-1.5 text-center text-[12px] font-bold text-[#38BDF8]">
                              في انتظار تأكيد التحويل • Awaiting Transfer Approval
                            </div>
                          )}

                          {booking.paymentStatus === 'cash_pending' && (
                            <button
                              id={`counter-cash-paid-${booking.id}`}
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyBookingId(booking.id);
                                try {
                                  await confirmBookingPayment(booking.id, staffActor);
                                } finally {
                                  setBusyBookingId(null);
                                }
                              }}
                              className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B0E14] py-2.5 px-3 flex items-center justify-center gap-2 font-black transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {isBusy ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Banknote className="w-4 h-4" />
                              )}
                              <span className="text-[13px] font-black">
                                تأكيد تحصيل الكاش • Mark Cash Paid
                              </span>
                            </button>
                          )}

                          <button
                            id={`counter-action-${booking.id}`}
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleProgressStatus(booking, 'completed')}
                            className="w-full carz-btn-primary rounded-xl py-3 px-4 flex items-center justify-center gap-2 cursor-pointer"
                          >
                            {isBusy ? (
                              <Loader2 className="w-5 h-5 animate-spin text-white" />
                            ) : (
                              <Check className="w-5 h-5 text-white shrink-0 stroke-[2.8]" />
                            )}
                            <BilingualLabel
                              ar="تم الاستلام"
                              en="Complete"
                              size="sm"
                              enClassName="text-white/85"
                            />
                          </button>
                        </div>
                      )}

                      {status === 'waiting' && (
                        <button
                          id={`counter-cancel-${booking.id}`}
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleProgressStatus(booking, 'cancelled')}
                          title="إلغاء الحجز / Cancel Booking"
                          aria-label="إلغاء الحجز / Cancel Booking"
                          className="w-12 h-12 rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/40 hover:bg-[#DC2626]/25 text-[#DC2626] flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Quick Walk-In Modal (portaled to body with pinned submit footer + scrollable fields) */}
      {walkInOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick Walk-In Form"
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center pt-[env(safe-area-inset-top)] sm:p-4"
          >
            <div className="bg-[#141923] border border-[#263042] rounded-t-3xl sm:rounded-2xl w-full max-w-md max-h-[85dvh] flex flex-col overflow-hidden shadow-2xl">
              <div className="shrink-0 px-5 pt-4 pb-3 border-b border-[#263042]/70 flex items-center justify-between gap-2">
                <BilingualLabel ar="تسجيل عربية جديدة" en="Quick Walk-In" size="md" />
                <button
                  type="button"
                  onClick={() => setWalkInOpen(false)}
                  aria-label="Close"
                  className="w-9 h-9 rounded-xl bg-[#0B0E14] border border-[#263042] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleWalkInSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <div className="flex-1 min-h-0 app-scroll px-5 py-4 flex flex-col gap-4">
                  {/* 2-Tile Vehicle Source Selector (Walk-in vs Neighboring Service Center) */}
                  <div className="flex flex-col gap-2">
                    <BilingualLabel ar="مصدر الدخول" en="Vehicle Source" size="sm" />
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        id="walkin-source-walk_in"
                        type="button"
                        onClick={() => setWalkInSource('walk_in')}
                        aria-pressed={walkInSource === 'walk_in'}
                        className={`rounded-2xl p-3.5 border-2 flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer ${
                          walkInSource === 'walk_in'
                            ? 'bg-[#38BDF8]/15 border-[#38BDF8] shadow-[0_6px_18px_-8px_rgba(56,189,248,0.6)]'
                            : 'bg-[#0B0E14] border-[#263042] hover:border-[#36455E]'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                            walkInSource === 'walk_in'
                              ? 'bg-[#38BDF8] text-[#0B0E14]'
                              : 'bg-[#141923] text-[#94A3B8]'
                          }`}
                        >
                          <Footprints className="w-5 h-5" />
                        </div>
                        <BilingualLabel
                          ar="عميل مباشر"
                          en="Walk-in"
                          size="sm"
                          align="center"
                          arClassName={
                            walkInSource === 'walk_in' ? 'text-[#38BDF8]' : 'text-white'
                          }
                        />
                      </button>

                      <button
                        id="walkin-source-service_center"
                        type="button"
                        onClick={() => setWalkInSource('service_center')}
                        aria-pressed={walkInSource === 'service_center'}
                        className={`rounded-2xl p-3.5 border-2 flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer ${
                          walkInSource === 'service_center'
                            ? 'bg-amber-500/15 border-amber-400 shadow-[0_6px_18px_-8px_rgba(245,158,11,0.55)]'
                            : 'bg-[#0B0E14] border-[#263042] hover:border-[#36455E]'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                            walkInSource === 'service_center'
                              ? 'bg-amber-400 text-[#0B0E14]'
                              : 'bg-[#141923] text-[#94A3B8]'
                          }`}
                        >
                          <Wrench className="w-5 h-5" />
                        </div>
                        <BilingualLabel
                          ar="مركز الصيانة المجاور"
                          en="Service Center"
                          size="xs"
                          align="center"
                          arClassName={
                            walkInSource === 'service_center'
                              ? 'text-amber-300'
                              : 'text-white'
                          }
                        />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="walkin-car">
                      <BilingualLabel
                        ar="نوع ولون العربية *"
                        en="Car Brand & Color (Required)"
                        size="sm"
                        arClassName="text-[#38BDF8]"
                      />
                    </label>
                    <div className="relative">
                      <Car className="w-5 h-5 text-[#38BDF8] absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                      <input
                        id="walkin-car"
                        type="text"
                        required
                        autoFocus
                        value={walkInCar}
                        onChange={(e) => setWalkInCar(e.target.value)}
                        placeholder="مثال: كيا سيراتو أبيض"
                        className="carz-input w-full rounded-xl py-3.5 pr-11 pl-3.5 text-[16px] font-extrabold border-[#38BDF8]/50"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="walkin-name">
                        <BilingualLabel ar="الاسم (اختياري)" en="Customer Name" size="xs" />
                      </label>
                      <input
                        id="walkin-name"
                        type="text"
                        value={walkInName}
                        onChange={(e) => setWalkInName(e.target.value)}
                        placeholder="عميل مباشر"
                        className="carz-input w-full rounded-xl px-3.5 py-2.5 text-[16px] font-medium"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="walkin-phone">
                        <BilingualLabel ar="رقم الموبايل" en="Phone Number" size="xs" />
                      </label>
                      <input
                        id="walkin-phone"
                        type="tel"
                        inputMode="tel"
                        dir="ltr"
                        value={walkInPhone}
                        onChange={(e) => setWalkInPhone(e.target.value)}
                        placeholder="010 1234 5678"
                        className="carz-input ltr-num w-full rounded-xl px-3.5 py-2.5 text-[16px] font-semibold text-left"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <BilingualLabel ar="الغسلة الأساسية" en="Main Service" size="sm" />
                    <div className="flex flex-col gap-2">
                      {mainServices.map((svc) => {
                        const selected = selectedWalkInMain?.id === svc.id;
                        return (
                          <button
                            key={svc.id}
                            type="button"
                            onClick={() => setWalkInMainId(svc.id)}
                            className={`w-full rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#192130] border-[#DC2626]'
                                : 'bg-[#0B0E14] border-[#263042] hover:border-[#36455E]'
                            }`}
                          >
                            <BilingualLabel ar={svc.name_ar} en={svc.name_en} size="xs" />
                            <span className="ltr-num text-[14px] font-extrabold text-white shrink-0">
                              {svc.price_egp} EGP
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <BilingualLabel ar="إضافات اختيارية" en="Add-ons" size="sm" />
                    <div className="flex flex-wrap gap-2">
                      {addonServices.map((addon) => {
                        const active = walkInAddonIds.includes(addon.id);
                        return (
                          <button
                            key={addon.id}
                            type="button"
                            onClick={() =>
                              setWalkInAddonIds((prev) =>
                                prev.includes(addon.id)
                                  ? prev.filter((id) => id !== addon.id)
                                  : [...prev, addon.id]
                              )
                            }
                            className={`rounded-xl px-3 py-2 border flex items-center gap-2 transition-all cursor-pointer ${
                              active
                                ? 'bg-[#38BDF8]/18 border-[#38BDF8] text-[#38BDF8]'
                                : 'bg-[#0B0E14] border-[#263042] text-[#CBD5E1]'
                            }`}
                          >
                            <span className="text-[13px] font-bold">{addon.name_ar}</span>
                            <span className="ltr-num text-[11px] font-extrabold opacity-85">
                              +{addon.price_egp}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="shrink-0 px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4 border-t border-[#263042]/70 bg-[#141923]">
                  <button
                    id="walkin-submit-btn"
                    type="submit"
                    disabled={walkInSubmitting || !walkInCar.trim()}
                    className="carz-btn-primary w-full rounded-xl py-3.5 px-4 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {walkInSubmitting ? (
                      <Loader2 className="w-5 h-5 animate-spin text-white" />
                    ) : (
                      <Plus className="w-5 h-5 text-white" />
                    )}
                    <span className="inline-flex flex-col items-center">
                      <span className="text-[15px] font-extrabold text-white leading-snug">
                        إضافة للطابور • <span className="ltr-num">{walkInTotal} EGP</span>
                      </span>
                      <span dir="ltr" className="text-[11px] font-medium text-white/80 leading-tight">
                        Add Walk-In to Queue
                      </span>
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
