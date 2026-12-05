import { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { sanitizePhone } from '../lib/phoneAuth';
import type {
  PayrollArchiveSummary,
  PayrollEntry,
  PayrollEntryType,
  PayrollRecord,
  PayrollStaffTag,
} from '../types';

export const STAFF_SUBROLE_META: Record<
  PayrollStaffTag,
  { ar: string; en: string; badgeClass: string }
> = {
  manager: {
    ar: 'مدير شيفت',
    en: 'Shift Manager',
    badgeClass: 'bg-purple-500/18 border-purple-400/50 text-purple-200',
  },
  receptionist: {
    ar: 'ريسبشن',
    en: 'Receptionist',
    badgeClass: 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300',
  },
  washing_staff: {
    ar: 'عامل غسيل',
    en: 'Washing Staff',
    badgeClass: 'bg-[#38BDF8]/15 border-[#38BDF8]/40 text-[#38BDF8]',
  },
  cafe_staff: {
    ar: 'موظف كافيه',
    en: 'Cafe Staff',
    badgeClass: 'bg-amber-500/18 border-amber-400/50 text-amber-300',
  },
};

export function normalizePayrollSubRole(raw: unknown): PayrollStaffTag {
  if (
    raw === 'manager' ||
    raw === 'receptionist' ||
    raw === 'washing_staff' ||
    raw === 'cafe_staff'
  ) {
    return raw;
  }
  return 'washing_staff';
}

function normalizeEntries(raw: unknown): PayrollEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx) => {
      const obj = (item ?? {}) as Record<string, unknown>;
      return {
        id: String(obj.id ?? `entry-${idx}`),
        type: (obj.type === 'deduction' ? 'deduction' : 'advance') as PayrollEntryType,
        amount: Number(obj.amount ?? 0),
        note: String(obj.note ?? ''),
        date: String(obj.date ?? ''),
        createdAtMs: Number(obj.createdAtMs ?? 0),
      };
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

function normalizeArchives(raw: unknown): PayrollArchiveSummary[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) => {
    const obj = (item ?? {}) as Record<string, unknown>;
    return {
      id: String(obj.id ?? `arch-${idx}`),
      settledAt: String(obj.settledAt ?? ''),
      baseSalary: Number(obj.baseSalary ?? 0),
      totalDeductions: Number(obj.totalDeductions ?? 0),
      netPaid: Number(obj.netPaid ?? 0),
      entriesCount: Number(obj.entriesCount ?? 0),
    };
  });
}

function mapDocToPayrollRecord(id: string, data: DocumentData): PayrollRecord {
  return {
    id,
    staffId: String(data.staffId ?? id),
    name: String(data.name ?? ''),
    phone: String(data.phone ?? ''),
    baseSalary: Number(data.baseSalary ?? 0),
    staffSubRole: normalizePayrollSubRole(data.staffSubRole),
    entries: normalizeEntries(data.entries),
    archives: normalizeArchives(data.archives),
    isOfflineWorker: Boolean(data.isOfflineWorker),
    updatedAt: data.updatedAt ?? null,
  };
}

export function getPayrollTotals(record: PayrollRecord) {
  const totalDeductions = record.entries.reduce((sum, e) => sum + e.amount, 0);
  const netRemaining = record.baseSalary - totalDeductions;
  return { totalDeductions, netRemaining };
}

export interface AddOfflineStaffInput {
  name: string;
  phone: string;
  baseSalary: number;
  staffSubRole?: PayrollStaffTag;
}

export async function addOfflineStaffMember(input: AddOfflineStaffInput): Promise<void> {
  const name = input.name.trim();
  if (!name) throw new Error('EMPTY_NAME');

  const phone = sanitizePhone(input.phone);
  const baseSalary = Math.max(0, Number.isFinite(input.baseSalary) ? input.baseSalary : 0);
  const staffSubRole: PayrollStaffTag = input.staffSubRole ?? 'washing_staff';

  await addDoc(collection(db, 'payroll'), {
    staffId: phone || `offline_${Date.now()}`,
    name,
    phone,
    baseSalary,
    staffSubRole,
    entries: [],
    archives: [],
    isOfflineWorker: true,
    updatedAt: serverTimestamp(),
  });
}

export async function updateStaffBaseSalary(
  record: PayrollRecord,
  baseSalary: number
): Promise<void> {
  const safeSalary = Math.max(0, Number.isFinite(baseSalary) ? baseSalary : 0);
  await setDoc(
    doc(db, 'payroll', record.id),
    {
      staffId: record.staffId,
      name: record.name,
      phone: record.phone,
      baseSalary: safeSalary,
      staffSubRole: record.staffSubRole,
      entries: record.entries,
      archives: record.archives,
      isOfflineWorker: record.isOfflineWorker,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function updateStaffSubRole(
  record: PayrollRecord,
  nextSubRole: PayrollStaffTag
): Promise<void> {
  await setDoc(
    doc(db, 'payroll', record.id),
    {
      staffId: record.staffId,
      name: record.name,
      phone: record.phone,
      baseSalary: record.baseSalary,
      staffSubRole: nextSubRole,
      entries: record.entries,
      archives: record.archives,
      isOfflineWorker: record.isOfflineWorker,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  // Sync subcategory back to Firestore `users` doc for app-linked staff accounts
  if (!record.isOfflineWorker) {
    try {
      await updateDoc(doc(db, 'users', record.id), {
        role: nextSubRole === 'cafe_staff' ? 'cafe_staff' : 'staff',
        staffSubRole: nextSubRole === 'cafe_staff' ? null : nextSubRole,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('[Carz Payroll] Could not sync staffSubRole to users doc:', err);
    }
  }
}

export interface AddPayrollEntryInput {
  type: PayrollEntryType;
  amount: number;
  note: string;
  date: string;
}

export async function addPayrollEntry(
  record: PayrollRecord,
  input: AddPayrollEntryInput
): Promise<void> {
  const amount = Math.max(0, Number.isFinite(input.amount) ? input.amount : 0);
  if (amount <= 0) throw new Error('INVALID_AMOUNT');

  const newEntry: PayrollEntry = {
    id: `pe_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    type: input.type,
    amount,
    note: input.note.trim(),
    date: input.date,
    createdAtMs: Date.now(),
  };

  const nextEntries = [newEntry, ...record.entries];

  await setDoc(
    doc(db, 'payroll', record.id),
    {
      staffId: record.staffId,
      name: record.name,
      phone: record.phone,
      baseSalary: record.baseSalary,
      entries: nextEntries,
      archives: record.archives,
      isOfflineWorker: record.isOfflineWorker,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function deletePayrollEntry(
  record: PayrollRecord,
  entryId: string
): Promise<void> {
  const nextEntries = record.entries.filter((e) => e.id !== entryId);
  await setDoc(
    doc(db, 'payroll', record.id),
    {
      entries: nextEntries,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function settleAndResetMonth(
  record: PayrollRecord,
  settledDateKey: string
): Promise<void> {
  const { totalDeductions, netRemaining } = getPayrollTotals(record);
  const archiveEntry: PayrollArchiveSummary = {
    id: `settle_${Date.now()}`,
    settledAt: settledDateKey,
    baseSalary: record.baseSalary,
    totalDeductions,
    netPaid: netRemaining,
    entriesCount: record.entries.length,
  };

  const nextArchives = [archiveEntry, ...record.archives].slice(0, 24);

  await setDoc(
    doc(db, 'payroll', record.id),
    {
      staffId: record.staffId,
      name: record.name,
      phone: record.phone,
      baseSalary: record.baseSalary,
      entries: [],
      archives: nextArchives,
      isOfflineWorker: record.isOfflineWorker,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function deleteOfflineStaffMember(recordId: string): Promise<void> {
  await deleteDoc(doc(db, 'payroll', recordId));
}

export function usePayroll(enabled = true) {
  const [payrollDocs, setPayrollDocs] = useState<PayrollRecord[]>([]);
  const [staffUsers, setStaffUsers] = useState<
    Array<{ id: string; name: string; phone: string; staffSubRole: PayrollStaffTag }>
  >([]);
  const [payrollLoaded, setPayrollLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const unsubPayroll = onSnapshot(
      collection(db, 'payroll'),
      (snap) => {
        setPayrollDocs(snap.docs.map((d) => mapDocToPayrollRecord(d.id, d.data())));
        setPayrollLoaded(true);
      },
      (err) => {
        console.warn('[Carz Payroll] Listener error:', err);
        setPayrollLoaded(true);
      }
    );

    const staffQuery = query(
      collection(db, 'users'),
      where('role', 'in', ['staff', 'cafe_staff'])
    );
    const unsubStaff = onSnapshot(
      staffQuery,
      (snap) => {
        setStaffUsers(
          snap.docs.map((d) => {
            const data = d.data();
            const derivedSubRole: PayrollStaffTag =
              data.role === 'cafe_staff'
                ? 'cafe_staff'
                : normalizePayrollSubRole(data.staffSubRole);
            return {
              id: d.id,
              name: String(data.full_name ?? 'موظف كارز'),
              phone: String(data.phone ?? d.id),
              staffSubRole: derivedSubRole,
            };
          })
        );
      },
      (err) => {
        console.warn('[Carz Payroll] Staff users listener error:', err);
      }
    );

    return () => {
      unsubPayroll();
      unsubStaff();
    };
  }, [enabled]);

  // Merge app staff (`users` where role in ['staff', 'cafe_staff']) with Firestore `payroll` records
  const records = useMemo(() => {
    if (!enabled) return [];
    const byId = new Map<string, PayrollRecord>();

    for (const docItem of payrollDocs) {
      byId.set(docItem.id, docItem);
    }

    for (const staff of staffUsers) {
      const existing = byId.get(staff.id);
      if (existing) {
        byId.set(staff.id, {
          ...existing,
          name: existing.name || staff.name,
          phone: existing.phone || staff.phone,
          staffSubRole: staff.staffSubRole,
          isOfflineWorker: false,
        });
      } else {
        byId.set(staff.id, {
          id: staff.id,
          staffId: staff.id,
          name: staff.name,
          phone: staff.phone,
          baseSalary: 0,
          staffSubRole: staff.staffSubRole,
          entries: [],
          archives: [],
          isOfflineWorker: false,
          updatedAt: null,
        });
      }
    }

    return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }, [enabled, payrollDocs, staffUsers]);

  const summary = useMemo(() => {
    let totalBase = 0;
    let totalDeductions = 0;
    let totalNetRemaining = 0;

    for (const r of records) {
      const { totalDeductions: ded, netRemaining } = getPayrollTotals(r);
      totalBase += r.baseSalary;
      totalDeductions += ded;
      totalNetRemaining += netRemaining;
    }

    return {
      staffCount: records.length,
      totalBase,
      totalDeductions,
      totalNetRemaining,
    };
  }, [records]);

  return {
    records,
    summary,
    loading: enabled && !payrollLoaded,
  };
}
