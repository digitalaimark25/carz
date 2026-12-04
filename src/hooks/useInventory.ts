import { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { InventoryItem } from '../types';

export interface CreateInventoryInput {
  name: string;
  quantity: number;
  unit?: string;
  minThreshold?: number;
}

export async function createInventoryItem(input: CreateInventoryInput): Promise<void> {
  const name = input.name.trim();
  if (!name) throw new Error('EMPTY_NAME');

  const quantity = Math.max(0, Number.isFinite(input.quantity) ? input.quantity : 0);
  const unit = input.unit?.trim() || 'unit';
  const minThreshold =
    input.minThreshold !== undefined && Number.isFinite(input.minThreshold)
      ? Math.max(0, input.minThreshold)
      : 2;

  await addDoc(collection(db, 'inventory'), {
    name,
    quantity,
    unit,
    minThreshold,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function setInventoryQuantity(itemId: string, nextQuantity: number): Promise<void> {
  const clamped = Math.max(0, Number.isFinite(nextQuantity) ? nextQuantity : 0);
  await updateDoc(doc(db, 'inventory', itemId), {
    quantity: clamped,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteInventoryItem(itemId: string): Promise<void> {
  await deleteDoc(doc(db, 'inventory', itemId));
}

export function useInventory(enabled = true) {
  const [rawItems, setRawItems] = useState<InventoryItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const unsubscribe = onSnapshot(
      collection(db, 'inventory'),
      (snapshot) => {
        const list: InventoryItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            quantity: typeof data.quantity === 'number' ? data.quantity : Number(data.quantity ?? 0),
            unit: String(data.unit ?? 'unit'),
            minThreshold:
              typeof data.minThreshold === 'number'
                ? data.minThreshold
                : Number(data.minThreshold ?? 2),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setRawItems(list);
        setLoaded(true);
      },
      (err) => {
        console.warn('[Carz Inventory] Listener error:', err);
        setLoaded(true);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  // Sort by low-stock priority first, then alphabetically by name
  const items = useMemo(() => {
    if (!enabled) return [];
    return [...rawItems].sort((a, b) => {
      const aLow = a.quantity <= a.minThreshold ? 0 : 1;
      const bLow = b.quantity <= b.minThreshold ? 0 : 1;
      if (aLow !== bLow) return aLow - bLow;
      return a.name.localeCompare(b.name, 'ar');
    });
  }, [enabled, rawItems]);

  const lowStockCount = useMemo(
    () => items.filter((item) => item.quantity <= item.minThreshold).length,
    [items]
  );

  return {
    items,
    totalCount: items.length,
    lowStockCount,
    loading: enabled && !loaded,
  };
}
