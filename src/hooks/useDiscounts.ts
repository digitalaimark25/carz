import { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Discount, DiscountType } from '../types';

export function normalizePromoCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function calculateDiscountAmount(subtotal: number, discount: Discount | null): number {
  if (!discount || !discount.active || subtotal <= 0) return 0;
  if (discount.type === 'percent') {
    const pct = Math.min(100, Math.max(0, discount.value));
    return Math.min(subtotal, Math.round((subtotal * pct) / 100));
  }
  return Math.min(subtotal, Math.max(0, Math.round(discount.value)));
}

export interface CreateDiscountInput {
  code: string;
  type: DiscountType;
  value: number;
}

export async function createDiscount(input: CreateDiscountInput): Promise<void> {
  const code = normalizePromoCode(input.code);
  if (!code) throw new Error('EMPTY_CODE');

  // Avoid duplicate promo codes
  const existing = await getDocs(
    query(collection(db, 'discounts'), where('code', '==', code))
  );
  if (!existing.empty) {
    throw new Error('DUPLICATE_CODE');
  }

  await addDoc(collection(db, 'discounts'), {
    code,
    type: input.type,
    value: Number(input.value),
    active: true,
    created_at: serverTimestamp(),
  });
}

export async function toggleDiscountActive(id: string, active: boolean): Promise<void> {
  await updateDoc(doc(db, 'discounts', id), { active });
}

export async function deleteDiscount(id: string): Promise<void> {
  await deleteDoc(doc(db, 'discounts', id));
}

export async function lookupActiveDiscount(rawCode: string): Promise<Discount | null> {
  const code = normalizePromoCode(rawCode);
  if (!code) return null;

  const snap = await getDocs(
    query(collection(db, 'discounts'), where('code', '==', code))
  );
  for (const d of snap.docs) {
    const data = d.data();
    if (data.active !== false) {
      return {
        id: d.id,
        code: String(data.code ?? code),
        type: data.type === 'fixed' ? 'fixed' : 'percent',
        value: Number(data.value ?? 0),
        active: true,
        created_at: data.created_at ?? null,
      };
    }
  }
  return null;
}

export function useDiscounts(enabled = true) {
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const q = query(collection(db, 'discounts'), orderBy('created_at', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: Discount[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            code: String(data.code ?? ''),
            type: data.type === 'fixed' ? 'fixed' : 'percent',
            value: Number(data.value ?? 0),
            active: data.active !== false,
            created_at: data.created_at ?? null,
          };
        });
        setDiscounts(list);
        setLoaded(true);
      },
      (err) => {
        console.warn('[Carz] Discounts listener error:', err);
        setLoaded(true);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  return {
    discounts: enabled ? discounts : [],
    loading: enabled && !loaded,
  };
}
