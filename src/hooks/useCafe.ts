import { useEffect, useMemo, useState } from 'react';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { db, firebaseConfig } from '../lib/firebase';
import {
  hashRecoveryPin,
  phoneToAuthEmail,
  sanitizePhone,
} from '../lib/phoneAuth';
import { getCairoDateKey, getLocalDateKey } from '../lib/storeInfo';
import type {
  CafeAppPaymentOption,
  CafeCategory,
  CafeMenuItem,
  CafeOrder,
  CafeOrderItem,
  CafeOrderSource,
  CafeOrderStatus,
  PaymentMethod,
  StaffActor,
  UserProfile,
} from '../types';

export const CAFE_CATEGORIES: Array<{
  id: CafeCategory;
  ar: string;
  en: string;
}> = [
  { id: 'hot_drinks', ar: 'مشروبات ساخنة', en: 'Hot Drinks' },
  { id: 'cold_drinks', ar: 'مشروبات باردة', en: 'Cold Drinks' },
  { id: 'snacks', ar: 'سناكس', en: 'Snacks' },
];

export const CAFE_PROMO_PRESETS: Array<{ ar: string; en: string; value: string }> = [
  { ar: 'بدون علامة', en: 'None', value: '' },
  { ar: 'الأكثر طلباً', en: 'Best Seller', value: 'الأكثر طلباً' },
  { ar: 'جديد', en: 'New', value: 'جديد' },
  { ar: 'عرض خاص', en: 'Special', value: 'عرض خاص' },
];

function normalizeCategory(raw: unknown): CafeCategory {
  if (raw === 'cold_drinks' || raw === 'snacks') return raw;
  return 'hot_drinks';
}

function mapDocToMenuItem(id: string, data: DocumentData): CafeMenuItem {
  return {
    id,
    name: String(data.name ?? '').trim(),
    price: Number(data.price ?? 0),
    category: normalizeCategory(data.category),
    badgeText: String(data.badgeText ?? '').trim(),
    available: data.available !== false,
    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

function normalizeOrderItems(raw: unknown): CafeOrderItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const obj = (item ?? {}) as Record<string, unknown>;
      return {
        menuItemId: String(obj.menuItemId ?? ''),
        name: String(obj.name ?? ''),
        price: Number(obj.price ?? 0),
        quantity: Math.max(1, Math.round(Number(obj.quantity ?? 1))),
      };
    })
    .filter((i) => i.name.length > 0);
}

function mapDocToCafeOrder(id: string, data: DocumentData): CafeOrder {
  const source: CafeOrderSource = data.orderSource === 'pos' ? 'pos' : 'app';
  const rawStatus = data.status;
  const status: CafeOrderStatus =
    rawStatus === 'preparing' || rawStatus === 'delivered' ? rawStatus : 'pending';

  const rawPayOpt = data.paymentOption;
  const paymentOption: CafeAppPaymentOption | null =
    rawPayOpt === 'cash_lounge' || rawPayOpt === 'add_to_wash_bill' ? rawPayOpt : null;

  const rawPayMethod = data.paymentMethod;
  const paymentMethod: PaymentMethod | null =
    rawPayMethod === 'cash' ||
    rawPayMethod === 'instapay' ||
    rawPayMethod === 'vodafone_cash'
      ? rawPayMethod
      : null;

  return {
    id,
    orderNumber: String(data.orderNumber ?? `#CF-${id.slice(0, 4).toUpperCase()}`),
    orderSource: source,
    bookingId: data.bookingId ? String(data.bookingId) : null,
    customerId: data.customerId ? String(data.customerId) : null,
    customerName: String(data.customerName ?? 'عميل كاشير'),
    customerPhone: data.customerPhone ? String(data.customerPhone) : undefined,
    carInfo: data.carInfo ? String(data.carInfo) : undefined,
    items: normalizeOrderItems(data.items),
    notes: String(data.notes ?? ''),
    totalAmount: Number(data.totalAmount ?? 0),
    paymentOption,
    paymentMethod,
    status,
    assignedStaffId: data.assignedStaffId ? String(data.assignedStaffId) : null,
    assignedStaffName: data.assignedStaffName ? String(data.assignedStaffName) : null,
    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

export function generateCafeOrderNumber(): string {
  const num = 100 + Math.floor(Math.random() * 900);
  return `#CF-${num}`;
}

export function getCafeOrderDateKey(order: CafeOrder): string {
  const ts = order.createdAt ?? order.updatedAt;
  if (ts && typeof ts.toDate === 'function') {
    return getLocalDateKey(ts.toDate());
  }
  return getLocalDateKey(new Date());
}

export function getCafeOrderMillis(order: CafeOrder): number {
  if (order.createdAt && typeof order.createdAt.toMillis === 'function') {
    return order.createdAt.toMillis();
  }
  return Date.now();
}

/**
 * Live Firestore listener on `cafe_menu`.
 * Zero hardcoded or pre-seeded items — starts completely empty until Owner adds items.
 */
export function useCafeMenu(enabled = true) {
  const [items, setItems] = useState<CafeMenuItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const unsubscribe = onSnapshot(
      collection(db, 'cafe_menu'),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => mapDocToMenuItem(d.id, d.data()))
          .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
        setItems(list);
        setLoaded(true);
      },
      (err) => {
        console.warn('[Carz Cafe] Menu listener error:', err);
        setLoaded(true);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  const availableItems = useMemo(
    () => items.filter((item) => item.available),
    [items]
  );

  return {
    items,
    availableItems,
    activeCount: availableItems.length,
    loading: enabled && !loaded,
  };
}

export interface CafeMenuPayload {
  name: string;
  price: number;
  category: CafeCategory;
  badgeText: string;
  available: boolean;
}

export async function createCafeMenuItem(payload: CafeMenuPayload): Promise<void> {
  await addDoc(collection(db, 'cafe_menu'), {
    name: payload.name.trim(),
    price: Math.max(0, Number(payload.price) || 0),
    category: payload.category,
    badgeText: payload.badgeText.trim(),
    available: payload.available,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateCafeMenuItem(
  id: string,
  payload: CafeMenuPayload
): Promise<void> {
  await updateDoc(doc(db, 'cafe_menu', id), {
    name: payload.name.trim(),
    price: Math.max(0, Number(payload.price) || 0),
    category: payload.category,
    badgeText: payload.badgeText.trim(),
    available: payload.available,
    updatedAt: serverTimestamp(),
  });
}

export async function toggleCafeMenuItemAvailability(
  id: string,
  available: boolean
): Promise<void> {
  await updateDoc(doc(db, 'cafe_menu', id), {
    available,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCafeMenuItem(id: string): Promise<void> {
  await deleteDoc(doc(db, 'cafe_menu', id));
}

/**
 * Live Firestore listener on `cafe_orders` for Cafe Staff & Owner Dashboard.
 */
export function useCafeOrders(enabled = true) {
  const [orders, setOrders] = useState<CafeOrder[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [todayKey] = useState(() => getLocalDateKey(new Date()));

  useEffect(() => {
    if (!enabled) return;

    const q = query(
      collection(db, 'cafe_orders'),
      orderBy('createdAt', 'desc'),
      limit(500)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => mapDocToCafeOrder(d.id, d.data()));
        setOrders(list);
        setLoaded(true);
      },
      (err) => {
        console.warn('[Carz Cafe] Orders listener error:', err);
        setLoaded(true);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  // Active queue: oldest-first so staff prepare orders in FIFO order
  const activeOrders = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'pending' || o.status === 'preparing')
        .sort((a, b) => getCafeOrderMillis(a) - getCafeOrderMillis(b)),
    [orders]
  );

  // Today's cafe sales from delivered/completed orders (plus POS orders marked delivered)
  const todaySalesEgp = useMemo(
    () =>
      orders
        .filter(
          (o) =>
            o.status === 'delivered' && getCafeOrderDateKey(o) === todayKey
        )
        .reduce((sum, o) => sum + o.totalAmount, 0),
    [orders, todayKey]
  );

  return {
    orders,
    activeOrders,
    todaySalesEgp,
    loading: enabled && !loaded,
  };
}

/**
 * Live Firestore listener on a customer's cafe orders linked to their current wash booking.
 * Uses single-field `where('customerId', '==', customerId)` to avoid composite index requirements.
 */
export function useCustomerBookingCafeOrders(
  customerId: string | undefined,
  bookingId: string | undefined
) {
  const [todayCairo] = useState(() => getCairoDateKey(new Date()));
  const [state, setState] = useState<{
    uid: string | undefined;
    items: CafeOrder[];
  }>({ uid: undefined, items: [] });

  useEffect(() => {
    if (!customerId) return;

    const q = query(
      collection(db, 'cafe_orders'),
      where('customerId', '==', customerId)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => mapDocToCafeOrder(d.id, d.data()))
          .sort((a, b) => getCafeOrderMillis(b) - getCafeOrderMillis(a));
        setState({ uid: customerId, items: list });
      },
      (err) => {
        console.warn('[Carz Cafe] Customer orders listener error:', err);
        setState({ uid: customerId, items: [] });
      }
    );

    return () => unsubscribe();
  }, [customerId]);

  const bookingOrders = useMemo(() => {
    if (!customerId || !bookingId || state.uid !== customerId) return [];
    return state.items.filter((o) => o.bookingId === bookingId);
  }, [customerId, bookingId, state]);

  const allOrders = useMemo(() => {
    if (!customerId || state.uid !== customerId) return [];
    return state.items;
  }, [customerId, state]);

  const todayOrders = useMemo(() => {
    if (!customerId || state.uid !== customerId) return [];
    return state.items.filter((o) => {
      if (o.status !== 'delivered') return true;
      const ts = o.createdAt ?? o.updatedAt;
      if (ts && typeof ts.toDate === 'function') {
        return getCairoDateKey(ts.toDate()) === todayCairo;
      }
      return true;
    });
  }, [customerId, state, todayCairo]);

  const activeOrdersCount = useMemo(
    () => allOrders.filter((o) => o.status !== 'delivered').length,
    [allOrders]
  );

  return {
    orders: bookingOrders,
    allOrders,
    todayOrders,
    activeOrdersCount,
    loading: Boolean(customerId) && state.uid !== customerId,
  };
}

export interface CreateAppCafeOrderPayload {
  bookingId: string | null;
  customerId: string;
  customerName: string;
  customerPhone: string;
  carInfo: string;
  items: CafeOrderItem[];
  notes: string;
  totalAmount: number;
  paymentOption: CafeAppPaymentOption;
  paymentMethod?: PaymentMethod | null;
}

export async function createAppCafeOrder(
  payload: CreateAppCafeOrderPayload
): Promise<string> {
  const orderNumber = generateCafeOrderNumber();
  const trimmedNotes = payload.notes.trim();
  await addDoc(collection(db, 'cafe_orders'), {
    orderNumber,
    orderSource: 'app',
    bookingId: payload.bookingId ?? null,
    customerId: payload.customerId,
    customerName: payload.customerName.trim() || 'عميل كارز',
    customerPhone: payload.customerPhone.trim(),
    carInfo: payload.carInfo.trim(),
    items: payload.items,
    notes: trimmedNotes,
    tableNote: trimmedNotes,
    totalAmount: Math.max(0, Math.round(payload.totalAmount)),
    paymentOption: payload.paymentOption,
    paymentMethod: payload.paymentMethod ?? null,
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return orderNumber;
}

export interface CreatePosCafeOrderPayload {
  customerName: string;
  items: CafeOrderItem[];
  notes: string;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  staff?: StaffActor;
}

export interface PosReceiptSnapshot {
  orderId: string;
  orderNumber: string;
  customerName: string;
  items: CafeOrderItem[];
  notes: string;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  issuedAt: Date;
}

export async function createPosCafeOrder(
  payload: CreatePosCafeOrderPayload
): Promise<PosReceiptSnapshot> {
  const orderNumber = generateCafeOrderNumber();
  const cleanName = payload.customerName.trim() || 'عميل كاشير';
  const totalAmount = Math.max(0, Math.round(payload.totalAmount));

  const docRef = await addDoc(collection(db, 'cafe_orders'), {
    orderNumber,
    orderSource: 'pos',
    bookingId: null,
    customerId: null,
    customerName: cleanName,
    customerPhone: '',
    carInfo: '',
    items: payload.items,
    notes: payload.notes.trim(),
    totalAmount,
    paymentOption: null,
    paymentMethod: payload.paymentMethod,
    status: 'preparing',
    assignedStaffId: payload.staff?.id ?? null,
    assignedStaffName: payload.staff?.name ?? null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return {
    orderId: docRef.id,
    orderNumber,
    customerName: cleanName,
    items: payload.items,
    notes: payload.notes.trim(),
    totalAmount,
    paymentMethod: payload.paymentMethod,
    issuedAt: new Date(),
  };
}

export async function updateCafeOrderStatus(
  orderId: string,
  status: CafeOrderStatus,
  staff?: StaffActor
): Promise<void> {
  const patch: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (staff) {
    patch.assignedStaffId = staff.id;
    patch.assignedStaffName = staff.name;
  }
  await updateDoc(doc(db, 'cafe_orders', orderId), patch);
}

export interface OwnerEditCafeOrderPayload {
  totalAmount: number;
  paymentMethod: PaymentMethod | null;
  paymentOption: CafeAppPaymentOption | null;
  customerName: string;
  orderSource: CafeOrderSource;
  assignedStaffName: string;
  timestamp?: Date | null;
}

export async function ownerUpdateCafeOrderTransaction(
  orderId: string,
  payload: OwnerEditCafeOrderPayload
): Promise<void> {
  const patch: Record<string, unknown> = {
    totalAmount: Math.max(0, Math.round(Number(payload.totalAmount) || 0)),
    paymentMethod: payload.paymentMethod,
    paymentOption: payload.paymentOption,
    customerName: payload.customerName.trim() || 'عميل كاشير',
    orderSource: payload.orderSource,
    assignedStaffName: payload.assignedStaffName.trim() || null,
    editedByOwner: true,
    lastEditedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (payload.timestamp && !Number.isNaN(payload.timestamp.getTime())) {
    patch.createdAt = Timestamp.fromDate(payload.timestamp);
  }
  await updateDoc(doc(db, 'cafe_orders', orderId), patch);
}

export async function ownerDeleteCafeOrder(orderId: string): Promise<void> {
  await deleteDoc(doc(db, 'cafe_orders', orderId));
}

/**
 * Live listener for all `cafe_staff` accounts so the Owner can view & manage them.
 */
export function useCafeStaffUsers(enabled = true) {
  const [staff, setStaff] = useState<UserProfile[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const q = query(collection(db, 'users'), where('role', '==', 'cafe_staff'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: UserProfile[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid ?? d.id),
            full_name: String(data.full_name ?? 'موظف كافيه'),
            phone: String(data.phone ?? d.id),
            car_info: String(data.car_info ?? ''),
            stamps: typeof data.stamps === 'number' ? data.stamps : 0,
            free_washes: typeof data.free_washes === 'number' ? data.free_washes : 0,
            role: 'cafe_staff',
            created_at: data.created_at ?? null,
          };
        });
        setStaff(list);
        setLoaded(true);
      },
      (err) => {
        console.warn('[Carz Cafe] Cafe staff listener error:', err);
        setLoaded(true);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  return {
    cafeStaff: staff,
    loading: enabled && !loaded,
  };
}

/**
 * Assigns an existing registered user (by Egyptian phone) to the `cafe_staff` role.
 */
export async function assignExistingUserAsCafeStaff(rawPhone: string): Promise<void> {
  const sanitized = sanitizePhone(rawPhone);
  if (sanitized.length < 10) {
    throw new Error('INVALID_PHONE');
  }
  const userRef = doc(db, 'users', sanitized);
  const snap = await getDoc(userRef);
  if (!snap.exists()) {
    throw new Error('USER_NOT_FOUND');
  }
  await updateDoc(userRef, {
    role: 'cafe_staff',
  });
}

/**
 * Removes `cafe_staff` role (reverts account back to `'customer'`).
 */
export async function removeCafeStaffRole(rawPhone: string): Promise<void> {
  const sanitized = sanitizePhone(rawPhone);
  if (!sanitized) return;
  await updateDoc(doc(db, 'users', sanitized), {
    role: 'customer',
  });
}

/**
 * Creates a brand-new `cafe_staff` login account using a temporary secondary Firebase app
 * so the currently logged-in Owner session is NOT interrupted.
 */
export async function createCafeStaffAccount(input: {
  fullName: string;
  phone: string;
  password: string;
  recoveryPin: string;
}): Promise<void> {
  const sanitized = sanitizePhone(input.phone);
  if (sanitized.length < 10) {
    throw new Error('INVALID_PHONE');
  }
  if (!/^\d{4}$/.test(input.recoveryPin.trim())) {
    throw new Error('INVALID_PIN');
  }

  const email = phoneToAuthEmail(sanitized);
  const secondaryAppName = `carz-cafe-staff-creator-${Date.now()}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
  const secondaryAuth = getAuth(secondaryApp);

  try {
    const credential = await createUserWithEmailAndPassword(
      secondaryAuth,
      email,
      input.password
    );
    const recoveryPinHash = await hashRecoveryPin(sanitized, input.recoveryPin.trim());

    await setDoc(doc(db, 'users', sanitized), {
      uid: credential.user.uid,
      full_name: input.fullName.trim(),
      phone: sanitized,
      car_info: '',
      stamps: 0,
      free_washes: 0,
      role: 'cafe_staff',
      recoveryPinHash,
      created_at: serverTimestamp(),
    });

    await firebaseSignOut(secondaryAuth);
  } finally {
    await deleteApp(secondaryApp);
  }
}
