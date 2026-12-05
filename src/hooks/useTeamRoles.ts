import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type {
  PayrollStaffTag,
  StaffSubRole,
  SubOwnerPermissions,
  UserRole,
} from '../types';

export interface ManagedUser {
  docId: string;
  uid: string;
  fullName: string;
  phone: string;
  carInfo: string;
  role: UserRole;
  staffSubRole: StaffSubRole | null;
  subOwnerPermissions: SubOwnerPermissions | null;
}

export type AssignableRole = 'staff' | 'cafe_staff' | 'sub_owner' | 'customer';

export const DEFAULT_SUB_OWNER_PERMISSIONS: SubOwnerPermissions = {
  viewTotalSummary: true,
  viewWashReports: true,
  viewCafeReports: true,
  viewTransactionLog: false,
  viewPayrollSummary: false,
  viewInventoryValue: false,
};

export const SUB_OWNER_PERMISSION_META: Array<{
  key: keyof SubOwnerPermissions;
  ar: string;
  en: string;
}> = [
  {
    key: 'viewTotalSummary',
    ar: 'ملخص الإيرادات الإجمالية (مغسلة + كافيه)',
    en: 'Total Combined Revenue Summary',
  },
  {
    key: 'viewWashReports',
    ar: 'تقارير المغسلة وتوزيع المصادر (أونلاين / مباشر / مركز الصيانة)',
    en: 'Car Wash Reports & Source Breakdown',
  },
  {
    key: 'viewCafeReports',
    ar: 'تقارير مبيعات الكافيه',
    en: 'Cafe Sales Reports',
  },
  {
    key: 'viewTransactionLog',
    ar: 'سجل العمليات التفصيلي بالتاريخ والوقت وأسماء الموظفين',
    en: 'Detailed Transaction Audit Log',
  },
  {
    key: 'viewPayrollSummary',
    ar: 'ملخص الرواتب والسلف (للاطلاع فقط)',
    en: 'Payroll Summary (Read-Only)',
  },
  {
    key: 'viewInventoryValue',
    ar: 'إجمالي قيمة المخزون (للاطلاع فقط)',
    en: 'Inventory Value Summary (Read-Only)',
  },
];

export function normalizeStaffSubRole(raw: unknown): StaffSubRole {
  if (raw === 'manager' || raw === 'receptionist' || raw === 'washing_staff') {
    return raw;
  }
  return 'washing_staff';
}

export function normalizeSubOwnerPermissions(raw: unknown): SubOwnerPermissions {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SUB_OWNER_PERMISSIONS };
  const obj = raw as Record<string, unknown>;
  return {
    viewTotalSummary: Boolean(obj.viewTotalSummary),
    viewWashReports: Boolean(obj.viewWashReports),
    viewCafeReports: Boolean(obj.viewCafeReports),
    viewTransactionLog: Boolean(obj.viewTransactionLog),
    viewPayrollSummary: Boolean(obj.viewPayrollSummary),
    viewInventoryValue: Boolean(obj.viewInventoryValue),
  };
}

function normalizeRole(raw: unknown): UserRole {
  if (
    raw === 'owner' ||
    raw === 'sub_owner' ||
    raw === 'staff' ||
    raw === 'cafe_staff' ||
    raw === 'admin'
  ) {
    return raw;
  }
  return 'customer';
}

function mapDocToManagedUser(docId: string, data: DocumentData): ManagedUser {
  const role = normalizeRole(data.role);
  return {
    docId,
    uid: String(data.uid ?? docId),
    fullName: String(data.full_name ?? 'مستخدم كارز').trim() || 'مستخدم كارز',
    phone: String(data.phone ?? docId).trim(),
    carInfo: String(data.car_info ?? '').trim(),
    role,
    staffSubRole:
      role === 'staff' || role === 'admin'
        ? normalizeStaffSubRole(data.staffSubRole)
        : null,
    subOwnerPermissions:
      role === 'sub_owner'
        ? normalizeSubOwnerPermissions(data.subOwnerPermissions)
        : null,
  };
}

/**
 * Live Firestore listener on all registered `users` for Owner Team & Role Management.
 */
export function useTeamRoles(enabled = true) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const unsubscribe = onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => mapDocToManagedUser(d.id, d.data()))
          .sort((a, b) => a.fullName.localeCompare(b.fullName, 'ar'));
        setUsers(list);
        setLoaded(true);
      },
      (err) => {
        console.warn('[Carz Team] Users listener error:', err);
        setLoaded(true);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  const washStaff = useMemo(
    () => users.filter((u) => u.role === 'staff' || u.role === 'admin'),
    [users]
  );

  const cafeStaff = useMemo(
    () => users.filter((u) => u.role === 'cafe_staff'),
    [users]
  );

  const subOwners = useMemo(
    () => users.filter((u) => u.role === 'sub_owner'),
    [users]
  );

  return {
    users,
    washStaff,
    cafeStaff,
    subOwners,
    activeTeamCount: washStaff.length + cafeStaff.length + subOwners.length,
    loading: enabled && !loaded,
  };
}

/**
 * Updates a non-owner user's role, optional `staffSubRole` (for wash staff),
 * or granular `subOwnerPermissions` (for read-only partners) in Firestore `users/{docId}`.
 * Syncs `staffSubRole` to `payroll/{docId}` only for salaried staff ('staff' | 'cafe_staff').
 */
export async function assignUserRole(
  target: ManagedUser,
  nextRole: AssignableRole,
  staffSubRole: StaffSubRole = 'washing_staff',
  subOwnerPermissions: SubOwnerPermissions = DEFAULT_SUB_OWNER_PERMISSIONS
): Promise<void> {
  if (target.role === 'owner') {
    throw new Error('CANNOT_MODIFY_OWNER');
  }

  const userPatch: Record<string, unknown> = {
    role: nextRole,
    staffSubRole: nextRole === 'staff' ? staffSubRole : null,
    subOwnerPermissions: nextRole === 'sub_owner' ? subOwnerPermissions : null,
    updatedAt: serverTimestamp(),
  };

  await updateDoc(doc(db, 'users', target.docId), userPatch);

  if (nextRole === 'staff' || nextRole === 'cafe_staff') {
    const payrollSubRole: PayrollStaffTag =
      nextRole === 'cafe_staff' ? 'cafe_staff' : staffSubRole;
    const payrollRef = doc(db, 'payroll', target.docId);
    const existing = await getDoc(payrollRef);

    if (!existing.exists()) {
      await setDoc(payrollRef, {
        staffId: target.docId,
        name: target.fullName,
        phone: target.phone,
        baseSalary: 0,
        staffSubRole: payrollSubRole,
        entries: [],
        archives: [],
        isOfflineWorker: false,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        payrollRef,
        {
          name: target.fullName,
          phone: target.phone,
          staffSubRole: payrollSubRole,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  }
}
