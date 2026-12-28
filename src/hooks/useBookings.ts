import { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { sanitizePhone } from '../lib/phoneAuth';
import {
  CARZ_STORE,
  getCairoDateKey,
  getWalkInAvailability,
  isSlotBlocked,
  isSlotPassedInCairo,
} from '../lib/storeInfo';
import { fetchBlockedDayOnce, fetchSlotConfigOnce } from './useSlotConfig';
import type {
  Booking,
  BookingAddonSnapshot,
  BookingSource,
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
  StaffActor,
  WashService,
} from '../types';

function resolveBookingSource(data: DocumentData): BookingSource {
  if (
    data.source === 'service_center' ||
    data.source === 'walk_in' ||
    data.source === 'online_booking'
  ) {
    return data.source;
  }
  return data.user_id ? 'online_booking' : 'walk_in';
}

function normalizeAddons(raw: unknown): BookingAddonSnapshot[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) => {
    if (typeof item === 'string') {
      return {
        id: `addon-${idx}`,
        name_ar: item,
        name_en: item,
        price_egp: 0,
        duration_mins: 0,
      };
    }
    const obj = item as Record<string, unknown>;
    return {
      id: String(obj.id ?? `addon-${idx}`),
      name_ar: String(obj.name_ar ?? ''),
      name_en: String(obj.name_en ?? ''),
      price_egp: Number(obj.price_egp ?? obj.price ?? 0),
      duration_mins: Number(obj.duration_mins ?? 0),
    };
  });
}

function mapDocToBooking(id: string, data: DocumentData): Booking {
  const rawMethod = data.paymentMethod;
  const paymentMethod: PaymentMethod | null =
    rawMethod === 'cash' || rawMethod === 'instapay' || rawMethod === 'vodafone_cash'
      ? rawMethod
      : null;

  const rawPayStatus = data.paymentStatus;
  const paymentStatus: PaymentStatus =
    rawPayStatus === 'cash_pending' ||
    rawPayStatus === 'pending_verification' ||
    rawPayStatus === 'paid' ||
    rawPayStatus === 'rejected'
      ? rawPayStatus
      : 'unpaid';

  return {
    id,
    ticket_code: String(data.ticket_code ?? data.ticket_number ?? '#CZ-000'),
    user_id: data.user_id ? String(data.user_id) : null,
    customer_name: String(data.customer_name ?? ''),
    customer_phone: String(data.customer_phone ?? ''),
    car_info: String(data.car_info ?? ''),
    service_name_ar: String(data.service_name_ar ?? data.main_service_ar ?? ''),
    service_name_en: String(data.service_name_en ?? data.main_service_en ?? ''),
    addons: normalizeAddons(data.addons),
    total_price: Number(data.total_price ?? 0),
    discount_code: data.discount_code ? String(data.discount_code) : null,
    discount_amount: typeof data.discount_amount === 'number' ? data.discount_amount : 0,
    slot_date: data.slot_date ? String(data.slot_date) : undefined,
    slot_time: String(data.slot_time ?? 'Walk-in Now'),
    source: resolveBookingSource(data),
    used_free_wash: Boolean(data.used_free_wash),
    status: (data.status as BookingStatus) || 'waiting',
    paymentMethod,
    paymentStatus,
    paymentScreenshot: data.paymentScreenshot ? String(data.paymentScreenshot) : null,
    paymentSubmittedAt: data.paymentSubmittedAt ?? null,
    paymentConfirmedAt: data.paymentConfirmedAt ?? null,
    assignedStaffId: data.assignedStaffId ? String(data.assignedStaffId) : null,
    assignedStaffName: data.assignedStaffName ? String(data.assignedStaffName) : null,
    rating: typeof data.rating === 'number' ? data.rating : null,
    reviewComment: data.reviewComment ? String(data.reviewComment) : null,
    ratingSubmitted: Boolean(data.ratingSubmitted),
    ratingDismissed: Boolean(data.ratingDismissed),
    ratingDismissedAt: data.ratingDismissedAt ?? null,
    ratedAt: data.ratedAt ?? null,
    specialRequest: data.specialRequest ? String(data.specialRequest) : null,
    created_at: data.created_at ?? null,
    updated_at: data.updated_at ?? null,
  };
}

export function getBookingTimestampMillis(booking: Booking): number {
  if (booking.created_at && typeof booking.created_at.toMillis === 'function') {
    return booking.created_at.toMillis();
  }
  return Date.now();
}

export function isBookingCompletedToday(booking: Booking): boolean {
  if (booking.status !== 'completed') return false;
  const ts = booking.updated_at ?? booking.created_at;
  if (!ts || typeof ts.toDate !== 'function') return true;
  const d = ts.toDate();
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export function generateTicketCode(): string {
  const num = 100 + Math.floor(Math.random() * 900);
  return `#CZ-${num}`;
}

export function makeSlotKey(dateKey: string, slotTime: string): string {
  return `${dateKey}__${slotTime}`;
}

export interface CreateBookingPayload {
  userId: string | null;
  customerName: string;
  customerPhone: string;
  carInfo: string;
  mainService: WashService;
  addons: WashService[];
  slotDate?: string;
  slotTime: string;
  source?: BookingSource;
  useFreeWash?: boolean;
  discountCode?: string | null;
  discountAmount?: number;
}

export async function createBooking(
  payload: CreateBookingPayload
): Promise<{ id: string; ticketCode: string }> {
  const now = new Date();
  const todayCairo = getCairoDateKey(now);
  const slotDate = payload.slotDate || todayCairo;
  const source: BookingSource =
    payload.source ?? (payload.userId ? 'online_booking' : 'walk_in');

  // Guard against past dates or passed slots for online customer bookings
  if (source === 'online_booking') {
    if (
      slotDate < todayCairo ||
      (payload.slotTime !== 'Walk-in Now' &&
        isSlotPassedInCairo(slotDate, payload.slotTime, now))
    ) {
      throw new Error('SLOT_PASSED');
    }
  }

  // Enforce live Owner-configured bays capacity & blocked dates/hours
  if (source === 'online_booking' || payload.slotTime !== 'Walk-in Now') {
    const [slotConfig, blockedDay] = await Promise.all([
      fetchSlotConfigOnce(),
      fetchBlockedDayOnce(slotDate),
    ]);

    if (source === 'online_booking' && payload.slotTime === 'Walk-in Now') {
      const walkInStatus = getWalkInAvailability(slotConfig, blockedDay, now);
      if (!walkInStatus.available) {
        throw new Error('WALKIN_CLOSED');
      }
    }

    if (source === 'online_booking' && blockedDay.isFullDayBlocked) {
      throw new Error('DAY_BLOCKED');
    }

    if (payload.slotTime !== 'Walk-in Now') {
      if (
        source === 'online_booking' &&
        isSlotBlocked(payload.slotTime, blockedDay.blockedHours)
      ) {
        throw new Error('SLOT_BLOCKED');
      }

      const activeBaysCount = slotConfig.bays.filter((b) => b.active).length;
      if (activeBaysCount === 0) {
        throw new Error('SLOT_FULL');
      }

      const existingSnap = await getDocs(
        query(collection(db, 'bookings'), where('slot_date', '==', slotDate))
      );
      const bookedInSlot = existingSnap.docs.filter((d) => {
        const data = d.data();
        return data.slot_time === payload.slotTime && data.status !== 'cancelled';
      }).length;

      if (bookedInSlot >= activeBaysCount) {
        throw new Error('SLOT_FULL');
      }
    }
  }

  const addonSnapshots: BookingAddonSnapshot[] = payload.addons.map((a) => ({
    id: a.id,
    name_ar: a.name_ar,
    name_en: a.name_en,
    price_egp: a.price_egp,
    duration_mins: a.duration_mins,
  }));

  const addonsTotal = addonSnapshots.reduce((sum, a) => sum + a.price_egp, 0);
  const usedFreeWash = Boolean(payload.useFreeWash);
  const mainPrice = usedFreeWash ? 0 : payload.mainService.price_egp;
  const subtotal = mainPrice + addonsTotal;
  const discountAmount = Math.min(subtotal, Math.max(0, Math.round(payload.discountAmount ?? 0)));
  const totalPrice = Math.max(0, subtotal - discountAmount);

  const ticketCode = generateTicketCode();

  // Note: free_washes deduction or stamp credit happens atomically in
  // completeBookingTransaction when staff marks the booking as 'completed'.
  const docRef = await addDoc(collection(db, 'bookings'), {
    ticket_code: ticketCode,
    user_id: payload.userId,
    customer_name: payload.customerName,
    customer_phone: payload.customerPhone,
    car_info: payload.carInfo,
    service_name_ar: payload.mainService.name_ar,
    service_name_en: payload.mainService.name_en,
    addons: addonSnapshots,
    total_price: totalPrice,
    discount_code: payload.discountCode && discountAmount > 0 ? payload.discountCode : null,
    discount_amount: discountAmount,
    slot_date: slotDate,
    slot_time: payload.slotTime,
    source,
    used_free_wash: usedFreeWash,
    status: 'waiting',
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });

  return { id: docRef.id, ticketCode };
}

/**
 * Updates a booking status ('washing', 'ready', or 'cancelled').
 * For 'completed', delegates to `completeBookingTransaction`.
 */
export async function updateBookingStatus(
  booking: Booking,
  nextStatus: BookingStatus,
  staff?: StaffActor
): Promise<void> {
  if (nextStatus === 'completed') {
    await completeBookingTransaction(booking, staff);
    return;
  }

  const bookingRef = doc(db, 'bookings', booking.id);
  const patch: Record<string, unknown> = {
    status: nextStatus,
    updated_at: serverTimestamp(),
  };
  if (staff && (nextStatus === 'ready' || nextStatus === 'washing')) {
    patch.assignedStaffId = staff.id;
    patch.assignedStaffName = staff.name;
  }
  await updateDoc(bookingRef, patch);
}

/**
 * Atomically marks a booking as 'completed' AND updates the customer's loyalty doc (`users/{customer_phone}`):
 * - Runs when both `booking.user_id` and `booking.customer_phone` are present.
 * - If `used_free_wash` is true: decrements `free_washes` by 1 (min 0).
 * - Otherwise: increments `stamps` by 1 (if `stamps + 1 >= 5`, resets `stamps` to 0 and increments `free_washes` by 1).
 */
export async function completeBookingTransaction(
  booking: Booking,
  staff?: StaffActor
): Promise<void> {
  const bookingRef = doc(db, 'bookings', booking.id);

  await runTransaction(db, async (tx) => {
    const bookingSnap = await tx.get(bookingRef);
    if (!bookingSnap.exists()) return;

    const currentData = bookingSnap.data();
    if (currentData.status === 'completed') {
      return;
    }

    const userId = currentData.user_id ? String(currentData.user_id) : null;
    const customerPhone = sanitizePhone(String(currentData.customer_phone ?? ''));
    const usedFreeWash = Boolean(currentData.used_free_wash);

    // Read user doc BEFORE any writes (Firestore transaction requirement)
    const userRef = userId && customerPhone ? doc(db, 'users', customerPhone) : null;
    const userSnap = userRef ? await tx.get(userRef) : null;

    // Write 1: mark booking completed + record staff member who closed it
    const bookingUpdate: Record<string, unknown> = {
      status: 'completed',
      updated_at: serverTimestamp(),
    };
    if (staff) {
      bookingUpdate.assignedStaffId = staff.id;
      bookingUpdate.assignedStaffName = staff.name;
    }
    tx.update(bookingRef, bookingUpdate);

    // Write 2: update loyalty counters if registered customer doc exists
    if (userRef && userSnap && userSnap.exists()) {
      const userData = userSnap.data();
      const currentStamps = Number(userData.stamps ?? 0);
      const currentFreeWashes = Number(userData.free_washes ?? 0);

      if (usedFreeWash) {
        tx.update(userRef, {
          free_washes: Math.max(0, currentFreeWashes - 1),
        });
      } else {
        const nextStamps = currentStamps + 1;
        if (nextStamps >= CARZ_STORE.stampsForFreeWash) {
          tx.update(userRef, {
            stamps: 0,
            free_washes: currentFreeWashes + 1,
          });
        } else {
          tx.update(userRef, {
            stamps: nextStamps,
          });
        }
      }
    }
  });
}

/**
 * Cancels a booking by setting its status to 'cancelled', freeing its slot immediately.
 */
export async function cancelBooking(bookingId: string): Promise<void> {
  const bookingRef = doc(db, 'bookings', bookingId);
  await updateDoc(bookingRef, {
    status: 'cancelled',
    updated_at: serverTimestamp(),
  });
}

export async function submitCashPayment(bookingId: string): Promise<void> {
  await updateDoc(doc(db, 'bookings', bookingId), {
    paymentMethod: 'cash',
    paymentStatus: 'cash_pending',
    paymentSubmittedAt: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
}

export async function submitDigitalPayment(
  bookingId: string,
  method: 'instapay' | 'vodafone_cash',
  screenshotDataUrl: string
): Promise<void> {
  await updateDoc(doc(db, 'bookings', bookingId), {
    paymentMethod: method,
    paymentStatus: 'pending_verification',
    paymentScreenshot: screenshotDataUrl,
    paymentSubmittedAt: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
}

export async function confirmBookingPayment(
  bookingId: string,
  staff?: StaffActor
): Promise<void> {
  const patch: Record<string, unknown> = {
    paymentStatus: 'paid',
    paymentConfirmedAt: serverTimestamp(),
    updated_at: serverTimestamp(),
  };
  if (staff) {
    patch.assignedStaffId = staff.id;
    patch.assignedStaffName = staff.name;
  }
  await updateDoc(doc(db, 'bookings', bookingId), patch);
}

export async function rejectBookingPayment(bookingId: string): Promise<void> {
  await updateDoc(doc(db, 'bookings', bookingId), {
    paymentStatus: 'rejected',
    updated_at: serverTimestamp(),
  });
}

export async function submitBookingRating(
  bookingId: string,
  rating: number,
  comment: string
): Promise<void> {
  const safeRating = Math.min(5, Math.max(1, Math.round(rating)));
  await updateDoc(doc(db, 'bookings', bookingId), {
    rating: safeRating,
    reviewComment: comment.trim() || null,
    ratingSubmitted: true,
    ratedAt: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
}

export async function dismissBookingRating(bookingId: string): Promise<void> {
  await updateDoc(doc(db, 'bookings', bookingId), {
    ratingDismissed: true,
    ratingDismissedAt: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
}

export async function updateBookingSpecialRequest(
  bookingId: string,
  specialRequest: string
): Promise<void> {
  const cleaned = specialRequest.trim().slice(0, 300);
  await updateDoc(doc(db, 'bookings', bookingId), {
    specialRequest: cleaned,
    updated_at: serverTimestamp(),
  });
}

export interface OwnerEditBookingPayload {
  totalPrice: number;
  paymentMethod: PaymentMethod | null;
  customerName: string;
  source: BookingSource;
  assignedStaffName: string;
  timestamp?: Date | null;
}

export async function ownerUpdateBookingTransaction(
  bookingId: string,
  payload: OwnerEditBookingPayload
): Promise<void> {
  const patch: Record<string, unknown> = {
    total_price: Math.max(0, Math.round(Number(payload.totalPrice) || 0)),
    paymentMethod: payload.paymentMethod,
    customer_name: payload.customerName.trim(),
    source: payload.source,
    assignedStaffName: payload.assignedStaffName.trim() || null,
    editedByOwner: true,
    lastEditedAt: serverTimestamp(),
    updated_at: serverTimestamp(),
  };
  if (payload.timestamp && !Number.isNaN(payload.timestamp.getTime())) {
    patch.paymentConfirmedAt = Timestamp.fromDate(payload.timestamp);
  }
  await updateDoc(doc(db, 'bookings', bookingId), patch);
}

export async function ownerDeleteBooking(bookingId: string): Promise<void> {
  await deleteDoc(doc(db, 'bookings', bookingId));
}

/**
 * Live Firestore subscription to cars currently in progress right now (`status == 'washing'`).
 */
export function useLiveQueue(enabled = true) {
  const [inProgressDocs, setInProgressDocs] = useState<Booking[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const q = query(collection(db, 'bookings'), where('status', '==', 'washing'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => mapDocToBooking(d.id, d.data()));
        setInProgressDocs(list);
        setLoaded(true);
      },
      (err) => {
        console.warn('[Carz] Live queue listener error:', err);
        setLoaded(true);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  const activeCars = useMemo(() => (enabled ? inProgressDocs : []), [enabled, inProgressDocs]);
  const queueCount = activeCars.length;
  const estimatedMins = queueCount * 15;

  return {
    queueCount,
    estimatedMins,
    loading: enabled && !loaded,
  };
}

/**
 * Live Firestore subscription tracking booked car counts per (dateKey, slotTime)
 * across Today + 2 days upfront (single-field `in` query, no composite index needed).
 */
export function useSlotAvailability(dateKeys: string[], enabled = true) {
  const [slotCounts, setSlotCounts] = useState<Record<string, number>>({});
  const dateKeysJoined = dateKeys.join(',');

  useEffect(() => {
    if (!enabled || dateKeys.length === 0) return;

    const q = query(collection(db, 'bookings'), where('slot_date', 'in', dateKeys));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const counts: Record<string, number> = {};
        for (const d of snapshot.docs) {
          const data = d.data();
          if (data.status === 'cancelled') continue;
          const dateKey = String(data.slot_date ?? '');
          const slotTime = String(data.slot_time ?? '');
          if (!dateKey || !slotTime || slotTime === 'Walk-in Now') continue;
          const key = makeSlotKey(dateKey, slotTime);
          counts[key] = (counts[key] ?? 0) + 1;
        }
        setSlotCounts(counts);
      },
      (err) => {
        console.warn('[Carz] Slot availability listener error:', err);
      }
    );

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, dateKeysJoined]);

  return slotCounts;
}

/**
 * Live Firestore subscription returning non-cancelled booking counts per `slot_time`
 * for a single `YYYY-MM-DD` date (used by Owner SlotsTab for any chosen date).
 */
export function useDateSlotCounts(dateKey: string, enabled = true) {
  const [state, setState] = useState<{
    key: string;
    counts: Record<string, number>;
  }>({ key: '', counts: {} });

  useEffect(() => {
    if (!enabled || !dateKey) return;

    const q = query(collection(db, 'bookings'), where('slot_date', '==', dateKey));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const counts: Record<string, number> = {};
        for (const d of snapshot.docs) {
          const data = d.data();
          if (data.status === 'cancelled') continue;
          const slotTime = String(data.slot_time ?? '');
          if (!slotTime || slotTime === 'Walk-in Now') continue;
          counts[slotTime] = (counts[slotTime] ?? 0) + 1;
        }
        setState({ key: dateKey, counts });
      },
      (err) => {
        console.warn('[Carz] Date slot counts listener error:', err);
        setState({ key: dateKey, counts: {} });
      }
    );

    return () => unsubscribe();
  }, [enabled, dateKey]);

  const counts = useMemo(
    () => (state.key === dateKey ? state.counts : {}),
    [state, dateKey]
  );

  return {
    counts,
    loading: enabled && Boolean(dateKey) && state.key !== dateKey,
  };
}

/**
 * Live Firestore subscription to all bookings for the signed-in customer.
 */
export function useCustomerBookings(userId: string | undefined) {
  const [state, setState] = useState<{
    uid: string | undefined;
    items: Booking[];
  }>({ uid: undefined, items: [] });

  useEffect(() => {
    if (!userId) return;

    const q = query(collection(db, 'bookings'), where('user_id', '==', userId));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => mapDocToBooking(d.id, d.data()))
          .sort((a, b) => getBookingTimestampMillis(b) - getBookingTimestampMillis(a));
        setState({ uid: userId, items: list });
      },
      (err) => {
        console.warn('[Carz] Customer bookings listener error:', err);
        setState({ uid: userId, items: [] });
      }
    );

    return () => unsubscribe();
  }, [userId]);

  const bookings = useMemo(
    () => (userId && state.uid === userId ? state.items : []),
    [state.items, state.uid, userId]
  );

  const loading = Boolean(userId) && state.uid !== userId;

  const activeBooking = useMemo(
    () =>
      bookings.find(
        (b) => b.status === 'waiting' || b.status === 'washing' || b.status === 'ready'
      ) ?? null,
    [bookings]
  );

  const completedBookings = useMemo(
    () => bookings.filter((b) => b.status === 'completed'),
    [bookings]
  );

  return { bookings, activeBooking, completedBookings, loading };
}

/**
 * Live Firestore subscription to bookings for the Staff Counter Dashboard.
 * Exposes `activeQueue` sorted oldest-first (waiting, washing, ready) plus today's counts.
 */
export function useAllBookings(enabled = true) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const q = query(collection(db, 'bookings'), orderBy('created_at', 'desc'), limit(1000));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => mapDocToBooking(d.id, d.data()));
        setBookings(list);
        setLoaded(true);
      },
      (err) => {
        console.warn('[Carz] All bookings listener error:', err);
        setLoaded(true);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  const allBookings = useMemo(() => (enabled ? bookings : []), [bookings, enabled]);
  const loading = enabled && !loaded;

  // Active Queue sorted OLDEST FIRST so earliest arriving cars are served first
  const activeQueue = useMemo(
    () =>
      allBookings
        .filter((b) => b.status === 'waiting' || b.status === 'washing' || b.status === 'ready')
        .sort((a, b) => getBookingTimestampMillis(a) - getBookingTimestampMillis(b)),
    [allBookings]
  );

  const waitingCount = useMemo(
    () => activeQueue.filter((b) => b.status === 'waiting').length,
    [activeQueue]
  );

  const washingCount = useMemo(
    () => activeQueue.filter((b) => b.status === 'washing').length,
    [activeQueue]
  );

  const completedTodayCount = useMemo(
    () => allBookings.filter((b) => isBookingCompletedToday(b)).length,
    [allBookings]
  );

  return {
    bookings: allBookings,
    activeQueue,
    waitingCount,
    washingCount,
    completedTodayCount,
    loading,
  };
}
