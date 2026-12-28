import { useEffect, useMemo, useState } from 'react';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { buildSlotsFromConfig, slotTimeTo24Hour } from '../lib/storeInfo';
import type { BlockedDaySlots, SlotConfig, WashBay } from '../types';

export const DEFAULT_SLOT_BAYS: WashBay[] = [
  { id: 'bay_1', name: 'Bay 1 / مكان ١', active: true },
  { id: 'bay_2', name: 'Bay 2 / مكان ٢', active: true },
  { id: 'bay_3', name: 'Bay 3 / مكان ٣', active: true },
  { id: 'bay_4', name: 'Bay 4 / مكان ٤', active: true },
];

export const DEFAULT_SLOT_CONFIG: SlotConfig = {
  bays: DEFAULT_SLOT_BAYS,
  openHour: 12, // 12:00 PM
  closeHour: 24, // 12:00 AM (Midnight) — produces 12 hourly slots: 12:00 PM – 11:00 PM
  slotDurationMinutes: 60,
  updatedAt: null,
};

export function createEmptyBlockedDay(dateKey: string): BlockedDaySlots {
  return {
    date: dateKey,
    isFullDayBlocked: false,
    blockedHours: [],
    reasons: {},
    updatedAt: null,
  };
}

function normalizeBays(raw: unknown): WashBay[] {
  if (!Array.isArray(raw)) return DEFAULT_SLOT_BAYS;
  const parsed: WashBay[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const name = String(obj.name ?? '').trim();
    if (!name) continue;
    const id = String(obj.id ?? `bay_${i + 1}`).trim() || `bay_${i + 1}`;
    parsed.push({
      id,
      name,
      active: obj.active !== false,
    });
  }
  return parsed.length > 0 ? parsed : DEFAULT_SLOT_BAYS;
}

export function mapDocToSlotConfig(data?: DocumentData | null): SlotConfig {
  if (!data) return DEFAULT_SLOT_CONFIG;
  const openHour = Number(data.openHour);
  const rawCloseHour = Number(data.closeHour);
  const duration = Number(data.slotDurationMinutes);

  const safeOpen = Number.isFinite(openHour) ? openHour : DEFAULT_SLOT_CONFIG.openHour;
  // Normalize closeHour 0 -> 24 (Midnight) so time comparisons never break
  const normalizedClose = rawCloseHour === 0 ? 24 : rawCloseHour;
  const safeClose = Number.isFinite(normalizedClose)
    ? normalizedClose
    : DEFAULT_SLOT_CONFIG.closeHour;
  const safeDuration =
    Number.isFinite(duration) && duration >= 30 && duration <= 180
      ? Math.round(duration)
      : DEFAULT_SLOT_CONFIG.slotDurationMinutes;

  return {
    bays: normalizeBays(data.bays),
    openHour: safeOpen,
    // Allow overnight hours (openHour > closeHour, e.g., 12 -> 2); fall back only when equal
    closeHour: safeClose !== safeOpen ? safeClose : DEFAULT_SLOT_CONFIG.closeHour,
    slotDurationMinutes: safeDuration,
    updatedAt: data.updatedAt ?? null,
  };
}

export function mapDocToBlockedDay(
  dateKey: string,
  data?: DocumentData | null
): BlockedDaySlots {
  if (!data) return createEmptyBlockedDay(dateKey);

  const blockedHours = Array.isArray(data.blockedHours)
    ? data.blockedHours.map((h) => String(h).trim()).filter(Boolean)
    : [];

  const reasons: Record<string, string> = {};
  if (data.reasons && typeof data.reasons === 'object' && !Array.isArray(data.reasons)) {
    for (const [k, v] of Object.entries(data.reasons as Record<string, unknown>)) {
      const cleaned = String(v ?? '').trim();
      if (cleaned) reasons[k] = cleaned;
    }
  }

  return {
    date: String(data.date ?? dateKey),
    isFullDayBlocked: Boolean(data.isFullDayBlocked),
    blockedHours,
    reasons,
    updatedAt: data.updatedAt ?? null,
  };
}

export async function fetchSlotConfigOnce(): Promise<SlotConfig> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'slot_config'));
    return snap.exists() ? mapDocToSlotConfig(snap.data()) : DEFAULT_SLOT_CONFIG;
  } catch (err) {
    console.warn('[Carz] fetchSlotConfigOnce failed, using defaults:', err);
    return DEFAULT_SLOT_CONFIG;
  }
}

export async function fetchBlockedDayOnce(dateKey: string): Promise<BlockedDaySlots> {
  try {
    const snap = await getDoc(doc(db, 'blocked_slots', dateKey));
    return snap.exists()
      ? mapDocToBlockedDay(dateKey, snap.data())
      : createEmptyBlockedDay(dateKey);
  } catch (err) {
    console.warn('[Carz] fetchBlockedDayOnce failed, assuming open:', err);
    return createEmptyBlockedDay(dateKey);
  }
}

/**
 * Live subscription to `settings/slot_config` (wash bays, active capacity, operating hours).
 */
export function useSlotConfig(enabled = true) {
  const [config, setConfig] = useState<SlotConfig>(DEFAULT_SLOT_CONFIG);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const unsubscribe = onSnapshot(
      doc(db, 'settings', 'slot_config'),
      (snap) => {
        setConfig(snap.exists() ? mapDocToSlotConfig(snap.data()) : DEFAULT_SLOT_CONFIG);
        setLoaded(true);
      },
      (err) => {
        console.warn('[Carz] slot_config listener error:', err);
        setLoaded(true);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  const activeBays = useMemo(
    () => config.bays.filter((b) => b.active),
    [config.bays]
  );

  const activeBaysCount = activeBays.length;

  const hourlySlots = useMemo(
    () =>
      buildSlotsFromConfig(
        config.openHour,
        config.closeHour,
        config.slotDurationMinutes
      ),
    [config.openHour, config.closeHour, config.slotDurationMinutes]
  );

  return {
    config,
    activeBays,
    activeBaysCount,
    hourlySlots,
    loading: enabled && !loaded,
  };
}

/**
 * Live subscription to a single day's `blocked_slots/{dateKey}` document.
 */
export function useBlockedDay(dateKey: string, enabled = true) {
  const [state, setState] = useState<{
    key: string;
    data: BlockedDaySlots;
  }>(() => ({ key: '', data: createEmptyBlockedDay(dateKey) }));

  useEffect(() => {
    if (!enabled || !dateKey) return;

    const unsubscribe = onSnapshot(
      doc(db, 'blocked_slots', dateKey),
      (snap) => {
        setState({
          key: dateKey,
          data: snap.exists()
            ? mapDocToBlockedDay(dateKey, snap.data())
            : createEmptyBlockedDay(dateKey),
        });
      },
      (err) => {
        console.warn('[Carz] blocked_slots listener error:', err);
        setState({ key: dateKey, data: createEmptyBlockedDay(dateKey) });
      }
    );

    return () => unsubscribe();
  }, [enabled, dateKey]);

  const blockedDay = useMemo(
    () => (state.key === dateKey ? state.data : createEmptyBlockedDay(dateKey)),
    [state, dateKey]
  );

  return {
    blockedDay,
    loading: enabled && Boolean(dateKey) && state.key !== dateKey,
  };
}

/**
 * Live subscriptions to multiple `blocked_slots/{dateKey}` docs (used by CustomerApp 3-day picker).
 */
export function useBlockedDaysMap(dateKeys: string[], enabled = true) {
  const [map, setMap] = useState<Record<string, BlockedDaySlots>>({});
  const joinedKeys = dateKeys.join(',');

  useEffect(() => {
    if (!enabled || dateKeys.length === 0) return;

    const unsubscribers = dateKeys.map((dateKey) =>
      onSnapshot(
        doc(db, 'blocked_slots', dateKey),
        (snap) => {
          setMap((prev) => ({
            ...prev,
            [dateKey]: snap.exists()
              ? mapDocToBlockedDay(dateKey, snap.data())
              : createEmptyBlockedDay(dateKey),
          }));
        },
        (err) => {
          console.warn(`[Carz] blocked_slots/${dateKey} listener error:`, err);
        }
      )
    );

    return () => {
      for (const unsub of unsubscribers) unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, joinedKeys]);

  return map;
}

export async function saveSlotConfigBays(
  currentConfig: SlotConfig,
  nextBays: WashBay[]
): Promise<void> {
  await setDoc(
    doc(db, 'settings', 'slot_config'),
    {
      bays: nextBays.map((b) => ({
        id: b.id,
        name: b.name.trim(),
        active: Boolean(b.active),
      })),
      openHour: currentConfig.openHour,
      closeHour: currentConfig.closeHour,
      slotDurationMinutes: currentConfig.slotDurationMinutes || 60,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function saveSlotConfigHours(
  currentConfig: SlotConfig,
  openHour: number,
  closeHour: number,
  slotDurationMinutes = 60
): Promise<void> {
  await setDoc(
    doc(db, 'settings', 'slot_config'),
    {
      bays: currentConfig.bays.map((b) => ({
        id: b.id,
        name: b.name.trim(),
        active: Boolean(b.active),
      })),
      openHour,
      closeHour,
      slotDurationMinutes: Math.max(30, Math.min(180, Math.round(slotDurationMinutes))),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function setFullDayBlocked(
  dateKey: string,
  isFullDayBlocked: boolean,
  existingDoc: BlockedDaySlots
): Promise<void> {
  await setDoc(
    doc(db, 'blocked_slots', dateKey),
    {
      date: dateKey,
      isFullDayBlocked,
      blockedHours: existingDoc.blockedHours,
      reasons: existingDoc.reasons,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function blockSlotHour(
  dateKey: string,
  slotValue: string,
  reason: string,
  existingDoc: BlockedDaySlots
): Promise<void> {
  const nextHours = existingDoc.blockedHours.includes(slotValue)
    ? existingDoc.blockedHours
    : [...existingDoc.blockedHours, slotValue];
  const nextReasons: Record<string, string> = { ...existingDoc.reasons };
  const trimmedReason = reason.trim();
  if (trimmedReason) {
    nextReasons[slotValue] = trimmedReason;
  } else {
    delete nextReasons[slotValue];
  }

  await setDoc(
    doc(db, 'blocked_slots', dateKey),
    {
      date: dateKey,
      isFullDayBlocked: existingDoc.isFullDayBlocked,
      blockedHours: nextHours,
      reasons: nextReasons,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function unblockSlotHour(
  dateKey: string,
  slotValue: string,
  existingDoc: BlockedDaySlots
): Promise<void> {
  const h24 = slotTimeTo24Hour(slotValue);
  const nextHours = existingDoc.blockedHours.filter(
    (h) => h !== slotValue && (!h24 || h !== h24)
  );
  const nextReasons: Record<string, string> = { ...existingDoc.reasons };
  delete nextReasons[slotValue];
  if (h24) delete nextReasons[h24];

  await setDoc(
    doc(db, 'blocked_slots', dateKey),
    {
      date: dateKey,
      isFullDayBlocked: existingDoc.isFullDayBlocked,
      blockedHours: nextHours,
      reasons: nextReasons,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}
