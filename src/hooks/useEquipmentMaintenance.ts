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
import { getLocalDateKey } from '../lib/storeInfo';
import type { EquipmentMaintenanceItem, EquipmentMaintenanceStatus } from '../types';

export interface EquipmentMaintenanceInput {
  equipmentName: string;
  serviceType: string;
  serviceDate: string;
  nextServiceDate: string;
}

function parseLocalDateMs(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime();
}

export function getMaintenanceDaysDiff(
  nextServiceDate: string,
  todayKey = getLocalDateKey(new Date())
): number | null {
  const nextMs = parseLocalDateMs(nextServiceDate);
  const todayMs = parseLocalDateMs(todayKey);
  if (nextMs === null || todayMs === null) return null;
  return Math.round((nextMs - todayMs) / (24 * 60 * 60 * 1000));
}

export function getMaintenanceStatus(
  nextServiceDate: string,
  todayKey = getLocalDateKey(new Date())
): EquipmentMaintenanceStatus {
  const diff = getMaintenanceDaysDiff(nextServiceDate, todayKey);
  if (diff === null) return 'scheduled';
  if (diff < 0) return 'overdue';
  if (diff <= 2) return 'due_soon';
  return 'scheduled';
}

export async function createEquipmentMaintenance(
  input: EquipmentMaintenanceInput
): Promise<void> {
  await addDoc(collection(db, 'equipment_maintenance'), {
    equipmentName: input.equipmentName.trim(),
    serviceType: input.serviceType.trim(),
    serviceDate: input.serviceDate,
    nextServiceDate: input.nextServiceDate,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateEquipmentMaintenance(
  id: string,
  input: EquipmentMaintenanceInput
): Promise<void> {
  await updateDoc(doc(db, 'equipment_maintenance', id), {
    equipmentName: input.equipmentName.trim(),
    serviceType: input.serviceType.trim(),
    serviceDate: input.serviceDate,
    nextServiceDate: input.nextServiceDate,
    updatedAt: serverTimestamp(),
  });
}

export async function rescheduleEquipmentMaintenance(
  id: string,
  serviceDate: string,
  nextServiceDate: string
): Promise<void> {
  await updateDoc(doc(db, 'equipment_maintenance', id), {
    serviceDate,
    nextServiceDate,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteEquipmentMaintenance(id: string): Promise<void> {
  await deleteDoc(doc(db, 'equipment_maintenance', id));
}

export function useEquipmentMaintenance(enabled = true) {
  const [todayKey] = useState(() => getLocalDateKey(new Date()));
  const [rawItems, setRawItems] = useState<EquipmentMaintenanceItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const unsubscribe = onSnapshot(
      collection(db, 'equipment_maintenance'),
      (snapshot) => {
        const list: EquipmentMaintenanceItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            equipmentName: String(data.equipmentName ?? ''),
            serviceType: String(data.serviceType ?? ''),
            serviceDate: String(data.serviceDate ?? ''),
            nextServiceDate: String(data.nextServiceDate ?? ''),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setRawItems(list);
        setLoaded(true);
      },
      (err) => {
        console.warn('[Carz Equipment] Listener error:', err);
        setLoaded(true);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  // Sort overdue first, then due_soon (<= 2 days), then scheduled — earliest date first
  const items = useMemo(() => {
    if (!enabled) return [];
    const rank: Record<EquipmentMaintenanceStatus, number> = {
      overdue: 0,
      due_soon: 1,
      scheduled: 2,
    };
    return [...rawItems].sort((a, b) => {
      const ra = rank[getMaintenanceStatus(a.nextServiceDate, todayKey)];
      const rb = rank[getMaintenanceStatus(b.nextServiceDate, todayKey)];
      if (ra !== rb) return ra - rb;
      return a.nextServiceDate.localeCompare(b.nextServiceDate);
    });
  }, [enabled, rawItems, todayKey]);

  const dueOrOverdueItems = useMemo(
    () =>
      items.filter((item) => {
        const st = getMaintenanceStatus(item.nextServiceDate, todayKey);
        return st === 'overdue' || st === 'due_soon';
      }),
    [items, todayKey]
  );

  return {
    items,
    dueOrOverdueItems,
    totalCount: items.length,
    dueCount: dueOrOverdueItems.length,
    todayKey,
    loading: enabled && !loaded,
  };
}
