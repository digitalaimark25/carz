import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Banknote,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  History,
  Loader2,
  MinusCircle,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import {
  addOfflineStaffMember,
  addPayrollEntry,
  deleteOfflineStaffMember,
  deletePayrollEntry,
  getPayrollTotals,
  settleAndResetMonth,
  STAFF_SUBROLE_META,
  updateStaffBaseSalary,
  updateStaffSubRole,
} from '../../hooks/usePayroll';
import { formatPhoneDisplay } from '../../lib/phoneAuth';
import { getLocalDateKey } from '../../lib/storeInfo';
import type {
  BilingualMessage,
  PayrollEntryType,
  PayrollRecord,
  PayrollStaffTag,
} from '../../types';

const PAYROLL_SUBROLE_OPTIONS: PayrollStaffTag[] = [
  'manager',
  'receptionist',
  'washing_staff',
  'cafe_staff',
];

interface PayrollTabProps {
  records: PayrollRecord[];
  summary: {
    staffCount: number;
    totalBase: number;
    totalDeductions: number;
    totalNetRemaining: number;
  };
  loading: boolean;
  onBack?: () => void;
}

export function PayrollTab({ records, summary, loading, onBack }: PayrollTabProps) {
  const [todayKey] = useState(() => getLocalDateKey(new Date()));

  // Add Offline Staff form
  const [addStaffOpen, setAddStaffOpen] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffBaseSalary, setStaffBaseSalary] = useState('');
  const [staffSubRole, setStaffSubRole] = useState<PayrollStaffTag>('washing_staff');
  const [staffSubmitting, setStaffSubmitting] = useState(false);
  const [staffError, setStaffError] = useState<BilingualMessage | null>(null);

  // Per-card interactive states
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingSalaryId, setEditingSalaryId] = useState<string | null>(null);
  const [salaryDraft, setSalaryDraft] = useState('');
  const [editingSubRoleId, setEditingSubRoleId] = useState<string | null>(null);

  // Inline Add Advance / Deduction form per employee
  const [entryFormStaffId, setEntryFormStaffId] = useState<string | null>(null);
  const [entryType, setEntryType] = useState<PayrollEntryType>('advance');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryNote, setEntryNote] = useState('');
  const [entryDate, setEntryDate] = useState(todayKey);

  // Expanded history + monthly reset confirmation + offline worker delete confirmation
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmSettleId, setConfirmSettleId] = useState<string | null>(null);
  const [confirmDeleteStaffId, setConfirmDeleteStaffId] = useState<string | null>(null);

  const handleAddStaff = async (e: FormEvent) => {
    e.preventDefault();
    setStaffError(null);
    if (!staffName.trim()) {
      setStaffError({ ar: 'اكتب اسم الموظف الأول', en: 'Enter staff member name' });
      return;
    }

    setStaffSubmitting(true);
    try {
      await addOfflineStaffMember({
        name: staffName.trim(),
        phone: staffPhone,
        baseSalary: Number(staffBaseSalary) || 0,
        staffSubRole,
      });
      setStaffName('');
      setStaffPhone('');
      setStaffBaseSalary('');
      setStaffSubRole('washing_staff');
      setAddStaffOpen(false);
    } catch (err) {
      console.error('[Carz Payroll] Add staff error:', err);
      setStaffError({
        ar: 'حصلت مشكلة في إضافة الموظف، جرب تاني',
        en: 'Could not add staff member — please retry',
      });
    } finally {
      setStaffSubmitting(false);
    }
  };

  const handleSaveSubRole = async (record: PayrollRecord, nextSubRole: PayrollStaffTag) => {
    setEditingSubRoleId(null);
    if (nextSubRole === record.staffSubRole) return;
    setBusyId(record.id);
    try {
      await updateStaffSubRole(record, nextSubRole);
    } catch (err) {
      console.error('[Carz Payroll] Update sub-role error:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSalary = async (record: PayrollRecord) => {
    const parsed = Number(salaryDraft);
    setEditingSalaryId(null);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed === record.baseSalary) return;

    setBusyId(record.id);
    try {
      await updateStaffBaseSalary(record, parsed);
    } catch (err) {
      console.error('[Carz Payroll] Save salary error:', err);
    } finally {
      setBusyId(null);
    }
  };

  const openEntryForm = (recordId: string) => {
    setEntryFormStaffId(recordId);
    setEntryType('advance');
    setEntryAmount('');
    setEntryNote('');
    setEntryDate(todayKey);
    setConfirmSettleId(null);
    setConfirmDeleteStaffId(null);
  };

  const handleAddEntry = async (e: FormEvent, record: PayrollRecord) => {
    e.preventDefault();
    const amount = Number(entryAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;

    setBusyId(record.id);
    try {
      await addPayrollEntry(record, {
        type: entryType,
        amount,
        note: entryNote,
        date: entryDate || todayKey,
      });
      setEntryFormStaffId(null);
      setExpandedId(record.id);
    } catch (err) {
      console.error('[Carz Payroll] Add entry error:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteEntry = async (record: PayrollRecord, entryId: string) => {
    setBusyId(record.id);
    try {
      await deletePayrollEntry(record, entryId);
    } catch (err) {
      console.error('[Carz Payroll] Delete entry error:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleSettleMonth = async (record: PayrollRecord) => {
    setBusyId(record.id);
    try {
      await settleAndResetMonth(record, todayKey);
      setConfirmSettleId(null);
    } catch (err) {
      console.error('[Carz Payroll] Settle month error:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteOfflineStaff = async (recordId: string) => {
    setBusyId(recordId);
    try {
      await deleteOfflineStaffMember(recordId);
      setConfirmDeleteStaffId(null);
    } catch (err) {
      console.error('[Carz Payroll] Delete staff error:', err);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header + Back + Add Staff Member CTA */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Queue"
              className="w-9 h-9 rounded-xl bg-[#141923] border border-[#263042] hover:border-[#38BDF8]/60 text-[#94A3B8] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          <BilingualLabel ar="الرواتب والسلف" en="Staff Payroll & Advances" size="lg" />
        </div>

        <button
          id="payroll-add-staff-btn"
          type="button"
          onClick={() => {
            setAddStaffOpen((prev) => !prev);
            setStaffError(null);
          }}
          className="carz-btn-primary w-full sm:w-auto rounded-2xl py-3 px-4 flex items-center justify-center gap-2 cursor-pointer"
        >
          {addStaffOpen ? (
            <X className="w-5 h-5 text-white shrink-0" />
          ) : (
            <UserPlus className="w-5 h-5 text-white shrink-0" />
          )}
          <BilingualLabel
            ar={addStaffOpen ? 'إغلاق النموذج' : 'إضافة موظف'}
            en={addStaffOpen ? 'Close Form' : 'Add Staff Member'}
            size="sm"
            enClassName="text-white/80"
          />
        </button>
      </div>

      {/* Period Summary Strip */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="carz-card rounded-2xl p-3 flex flex-col gap-0.5">
          <span className="ltr-num text-[18px] sm:text-[22px] font-black text-white leading-tight">
            {summary.totalBase.toLocaleString('en-US')}
          </span>
          <BilingualLabel ar="إجمالي الرواتب" en="Base (EGP)" size="xs" />
        </div>

        <div className="carz-card rounded-2xl p-3 border-amber-500/35 flex flex-col gap-0.5">
          <span className="ltr-num text-[18px] sm:text-[22px] font-black text-amber-400 leading-tight">
            -{summary.totalDeductions.toLocaleString('en-US')}
          </span>
          <BilingualLabel ar="السلف والخصم" en="Deducted" size="xs" />
        </div>

        <div className="rounded-2xl p-3 bg-[#10221D] border border-[#10B981]/45 flex flex-col gap-0.5">
          <span
            className={`ltr-num text-[18px] sm:text-[22px] font-black leading-tight ${
              summary.totalNetRemaining < 0 ? 'text-red-400' : 'text-[#10B981]'
            }`}
          >
            {summary.totalNetRemaining.toLocaleString('en-US')}
          </span>
          <BilingualLabel
            ar="المتبقي للصرف"
            en="Net Due (EGP)"
            size="xs"
            arClassName="text-[#10B981]"
          />
        </div>
      </section>

      {/* Add Offline Staff Member Form */}
      {addStaffOpen && (
        <form
          onSubmit={handleAddStaff}
          className="carz-card rounded-2xl p-4 sm:p-5 border-[#38BDF8]/40 flex flex-col gap-3.5"
        >
          <BilingualLabel
            ar="إضافة موظف أو عامل (بدون حساب تطبيق)"
            en="Add Offline Worker to Payroll"
            size="md"
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="payroll-staff-name">
              <BilingualLabel ar="اسم الموظف *" en="Employee Name" size="xs" />
            </label>
            <input
              id="payroll-staff-name"
              type="text"
              required
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="مثال: محمود حسن"
              className="carz-input w-full rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="payroll-staff-phone">
                <BilingualLabel ar="رقم الموبايل (اختياري)" en="Phone Number" size="xs" />
              </label>
              <input
                id="payroll-staff-phone"
                type="tel"
                inputMode="tel"
                dir="ltr"
                value={staffPhone}
                onChange={(e) => setStaffPhone(e.target.value)}
                placeholder="010 1234 5678"
                className="carz-input ltr-num w-full rounded-xl px-3.5 py-2.5 text-[16px] font-semibold text-left"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="payroll-staff-salary">
                <BilingualLabel ar="الراتب الأساسي (EGP)" en="Base Salary (EGP)" size="xs" />
              </label>
              <input
                id="payroll-staff-salary"
                type="number"
                min={0}
                inputMode="numeric"
                dir="ltr"
                value={staffBaseSalary}
                onChange={(e) => setStaffBaseSalary(e.target.value)}
                placeholder="5000"
                className="carz-input ltr-num w-full rounded-xl px-3.5 py-2.5 text-[16px] font-bold text-left"
              />
            </div>
          </div>

          {/* Subcategory Selector for Offline Worker */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="payroll-staff-subrole">
              <BilingualLabel ar="المسمى الوظيفي" en="Job Title / Role" size="xs" />
            </label>
            <select
              id="payroll-staff-subrole"
              value={staffSubRole}
              onChange={(e) => setStaffSubRole(e.target.value as PayrollStaffTag)}
              className="carz-input w-full rounded-xl px-3.5 py-2.5 text-[15px] font-bold cursor-pointer"
            >
              {PAYROLL_SUBROLE_OPTIONS.map((opt) => (
                <option key={opt} value={opt} className="bg-[#0B0E14] text-white">
                  {STAFF_SUBROLE_META[opt].ar} • {STAFF_SUBROLE_META[opt].en}
                </option>
              ))}
            </select>
          </div>

          {staffError && (
            <div className="rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/40 px-3.5 py-2">
              <BilingualLabel
                ar={staffError.ar}
                en={staffError.en}
                size="xs"
                arClassName="text-red-300"
              />
            </div>
          )}

          <button
            id="payroll-staff-submit-btn"
            type="submit"
            disabled={staffSubmitting}
            className="carz-btn-primary w-full rounded-xl py-3 px-4 flex items-center justify-center gap-2 cursor-pointer"
          >
            {staffSubmitting && <Loader2 className="w-4 h-4 animate-spin text-white" />}
            <BilingualLabel
              ar="حفظ الموظف"
              en="Save Staff Member"
              size="sm"
              align="center"
              enClassName="text-white/80"
            />
          </button>
        </form>
      )}

      {/* Staff Roster Cards */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <BilingualLabel ar="كشف الموظفين والعمال" en="Staff Roster" size="md" />
          <span className="ltr-num text-[12px] font-bold text-[#38BDF8]">
            {records.length} {records.length === 1 ? 'Employee' : 'Employees'}
          </span>
        </div>

        {loading ? (
          <div className="carz-card rounded-2xl p-10 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
          </div>
        ) : records.length === 0 ? (
          <div className="carz-card rounded-2xl p-10 text-center flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-[#0B0E14] border border-[#263042] flex items-center justify-center">
              <Users className="w-7 h-7 text-[#38BDF8]" />
            </div>
            <BilingualLabel
              ar="مفيش موظفين مسجلين في الكشف لسه"
              en="No staff members in payroll yet"
              size="md"
              align="center"
            />
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {records.map((record) => {
              const { totalDeductions, netRemaining } = getPayrollTotals(record);
              const isOverDeducted = netRemaining < 0;
              const isBusy = busyId === record.id;
              const isEditingSalary = editingSalaryId === record.id;
              const isEditingSubRole = editingSubRoleId === record.id;
              const isAddingEntry = entryFormStaffId === record.id;
              const isExpanded = expandedId === record.id;
              const isConfirmingSettle = confirmSettleId === record.id;
              const isConfirmingDelete = confirmDeleteStaffId === record.id;
              const roleMeta = STAFF_SUBROLE_META[record.staffSubRole ?? 'washing_staff'];

              return (
                <article
                  key={record.id}
                  className="carz-card rounded-2xl p-4 flex flex-col gap-3.5"
                >
                  {/* Employee Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-[17px] font-black text-white leading-tight truncate">
                          {record.name}
                        </h3>
                        <button
                          id={`payroll-subrole-badge-${record.id}`}
                          type="button"
                          onClick={() =>
                            setEditingSubRoleId((prev) =>
                              prev === record.id ? null : record.id
                            )
                          }
                          title="Tap to change job title / role"
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-extrabold transition-opacity hover:opacity-90 cursor-pointer ${roleMeta.badgeClass}`}
                        >
                          <span>
                            {roleMeta.ar} • {roleMeta.en}
                          </span>
                          <Pencil className="w-2.5 h-2.5 opacity-75" />
                        </button>
                      </div>

                      {record.phone && (
                        <a
                          href={`tel:${record.phone}`}
                          className="inline-flex items-center gap-1 text-[12px] font-bold text-[#38BDF8] hover:underline w-fit"
                        >
                          <Phone className="w-3 h-3" />
                          <span className="ltr-num">{formatPhoneDisplay(record.phone)}</span>
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        id={`payroll-edit-salary-${record.id}`}
                        type="button"
                        onClick={() => {
                          setEditingSalaryId(record.id);
                          setSalaryDraft(String(record.baseSalary));
                        }}
                        className="rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#38BDF8]/60 px-2.5 py-1.5 flex items-center gap-1 text-[11px] font-bold text-white cursor-pointer"
                      >
                        <Pencil className="w-3 h-3 text-[#38BDF8]" />
                        <span>الراتب</span>
                      </button>

                      {record.isOfflineWorker && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteStaffId(record.id)}
                          aria-label={`Remove ${record.name}`}
                          className="w-8 h-8 rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Inline Edit Subcategory Strip */}
                  {isEditingSubRole && (
                    <div className="rounded-xl bg-[#0B0E14] border border-[#38BDF8]/50 p-2.5 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <BilingualLabel
                          ar="تغيير المسمى الوظيفي"
                          en="Change Job Title / Role"
                          size="xs"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingSubRoleId(null)}
                          className="text-[#94A3B8] hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {PAYROLL_SUBROLE_OPTIONS.map((opt) => {
                          const meta = STAFF_SUBROLE_META[opt];
                          const active = record.staffSubRole === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSaveSubRole(record, opt)}
                              className={`rounded-lg py-2 px-2 border text-[11px] font-extrabold transition-all cursor-pointer ${
                                active
                                  ? meta.badgeClass
                                  : 'bg-[#141923] border-[#263042] text-[#CBD5E1] hover:border-[#36455E]'
                              }`}
                            >
                              {meta.ar}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Inline Edit Base Salary Strip */}
                  {isEditingSalary && (
                    <div className="rounded-xl bg-[#0B0E14] border border-[#38BDF8]/50 p-3 flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        dir="ltr"
                        autoFocus
                        value={salaryDraft}
                        onChange={(e) => setSalaryDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSaveSalary(record);
                          } else if (e.key === 'Escape') {
                            setEditingSalaryId(null);
                          }
                        }}
                        placeholder="Base Salary (EGP)"
                        className="carz-input ltr-num flex-1 min-w-0 rounded-lg px-3 py-2 text-[16px] font-bold text-left"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveSalary(record)}
                        className="rounded-lg bg-[#10B981] text-[#0B0E14] px-3 py-2 font-black text-[12px] flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                        حفظ
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSalaryId(null)}
                        className="rounded-lg bg-[#141923] border border-[#263042] text-[#94A3B8] p-2 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Delete Offline Worker Confirmation */}
                  {isConfirmingDelete && (
                    <div className="rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/45 p-3 flex items-center justify-between gap-2">
                      <BilingualLabel
                        ar="حذف الموظف من كشف الرواتب؟"
                        en="Remove from payroll?"
                        size="xs"
                        arClassName="text-red-300"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteOfflineStaff(record.id)}
                          className="rounded-lg bg-[#DC2626] text-white px-3 py-1.5 text-[12px] font-bold cursor-pointer"
                        >
                          حذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteStaffId(null)}
                          className="rounded-lg bg-[#0B0E14] border border-[#263042] text-[#CBD5E1] px-3 py-1.5 text-[12px] font-bold cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 3-Metric Salary Breakdown */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl bg-[#0B0E14] border border-[#263042] p-2.5 flex flex-col items-center text-center gap-0.5">
                      <span className="ltr-num text-[15px] sm:text-[17px] font-black text-white">
                        {record.baseSalary.toLocaleString('en-US')}
                      </span>
                      <span className="text-[10px] font-bold text-[#94A3B8]">الراتب الأساسي</span>
                    </div>

                    <div className="rounded-xl bg-[#0B0E14] border border-amber-500/35 p-2.5 flex flex-col items-center text-center gap-0.5">
                      <span className="ltr-num text-[15px] sm:text-[17px] font-black text-amber-400">
                        -{totalDeductions.toLocaleString('en-US')}
                      </span>
                      <span className="text-[10px] font-bold text-[#94A3B8]">سلف وخصومات</span>
                    </div>

                    <div
                      className={`rounded-xl p-2.5 border flex flex-col items-center text-center gap-0.5 ${
                        isOverDeducted
                          ? 'bg-[#DC2626]/15 border-[#DC2626]/55'
                          : 'bg-[#10221D] border-[#10B981]/50'
                      }`}
                    >
                      <span
                        className={`ltr-num text-[15px] sm:text-[17px] font-black ${
                          isOverDeducted ? 'text-red-300' : 'text-[#10B981]'
                        }`}
                      >
                        {netRemaining.toLocaleString('en-US')}
                      </span>
                      <span
                        className={`text-[10px] font-bold ${
                          isOverDeducted ? 'text-red-300' : 'text-[#10B981]'
                        }`}
                      >
                        المتبقي للصرف
                      </span>
                    </div>
                  </div>

                  {/* Inline Add Advance / Deduction Form */}
                  {isAddingEntry ? (
                    <form
                      onSubmit={(e) => void handleAddEntry(e, record)}
                      className="rounded-xl bg-[#0B0E14] border border-[#38BDF8]/45 p-3.5 flex flex-col gap-3"
                    >
                      <div className="flex items-center justify-between">
                        <BilingualLabel
                          ar="إضافة سلفة أو خصم"
                          en="Add Advance or Deduction"
                          size="xs"
                          arClassName="text-[#38BDF8]"
                        />
                        <button
                          type="button"
                          onClick={() => setEntryFormStaffId(null)}
                          className="text-[#94A3B8] hover:text-white p-1 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Type Toggle: Advance vs Deduction */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setEntryType('advance')}
                          className={`rounded-xl py-2 px-3 border flex items-center justify-center gap-1.5 text-[13px] font-bold cursor-pointer ${
                            entryType === 'advance'
                              ? 'bg-[#38BDF8]/18 border-[#38BDF8] text-[#38BDF8]'
                              : 'bg-[#141923] border-[#263042] text-[#94A3B8]'
                          }`}
                        >
                          <Wallet className="w-4 h-4" />
                          <span>سلفة • Advance</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setEntryType('deduction')}
                          className={`rounded-xl py-2 px-3 border flex items-center justify-center gap-1.5 text-[13px] font-bold cursor-pointer ${
                            entryType === 'deduction'
                              ? 'bg-[#DC2626]/18 border-[#DC2626] text-red-300'
                              : 'bg-[#141923] border-[#263042] text-[#94A3B8]'
                          }`}
                        >
                          <MinusCircle className="w-4 h-4" />
                          <span>خصم • Deduction</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10.5px] font-bold text-[#94A3B8]">
                            المبلغ (EGP) *
                          </span>
                          <input
                            type="number"
                            required
                            min={1}
                            inputMode="numeric"
                            dir="ltr"
                            autoFocus
                            value={entryAmount}
                            onChange={(e) => setEntryAmount(e.target.value)}
                            placeholder="200"
                            className="carz-input ltr-num rounded-xl px-3 py-2 text-[16px] font-bold text-left"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <span className="text-[10.5px] font-bold text-[#94A3B8]">التاريخ</span>
                          <input
                            type="date"
                            dir="ltr"
                            value={entryDate}
                            onChange={(e) => setEntryDate(e.target.value)}
                            className="carz-input ltr-num rounded-xl px-2.5 py-2 text-[14px] font-bold text-left"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <span className="text-[10.5px] font-bold text-[#94A3B8]">
                          السبب أو ملاحظة (اختياري)
                        </span>
                        <input
                          type="text"
                          value={entryNote}
                          onChange={(e) => setEntryNote(e.target.value)}
                          placeholder={
                            entryType === 'advance' ? 'مثال: سلفة نقدية' : 'مثال: تأخير'
                          }
                          className="carz-input rounded-xl px-3 py-2 text-[15px] font-medium"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isBusy || !entryAmount}
                        className="carz-btn-primary w-full rounded-xl py-2.5 px-4 flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isBusy && <Loader2 className="w-4 h-4 animate-spin text-white" />}
                        <BilingualLabel
                          ar={entryType === 'advance' ? 'تسجيل السلفة' : 'تسجيل الخصم'}
                          en={entryType === 'advance' ? 'Save Advance' : 'Save Deduction'}
                          size="xs"
                          align="center"
                          enClassName="text-white/80"
                        />
                      </button>
                    </form>
                  ) : (
                    /* Primary Action Buttons */
                    <div className="flex items-center gap-2">
                      <button
                        id={`payroll-add-entry-${record.id}`}
                        type="button"
                        onClick={() => openEntryForm(record.id)}
                        className="flex-1 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/45 hover:bg-[#38BDF8]/25 text-[#38BDF8] py-2.5 px-3 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4 shrink-0 stroke-[2.6]" />
                        <span className="inline-flex flex-col items-start text-start">
                          <span className="text-[13px] font-extrabold leading-tight">
                            إضافة سلفة أو خصم
                          </span>
                          <span dir="ltr" className="text-[9.5px] opacity-80 leading-tight">
                            Add Advance / Deduction
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId((prev) => (prev === record.id ? null : record.id))
                        }
                        className="rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#38BDF8]/50 px-3 py-2.5 flex items-center gap-1.5 text-[12px] font-bold text-[#CBD5E1] shrink-0 cursor-pointer"
                      >
                        <span className="ltr-num">{record.entries.length}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  )}

                  {/* Expanded Itemized History & Monthly Settlement Reset */}
                  {isExpanded && (
                    <div className="pt-2 border-t border-[#263042] flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <BilingualLabel
                          ar="سجل السلف والخصومات الحالية"
                          en="Current Month Entries"
                          size="xs"
                        />
                      </div>

                      {record.entries.length === 0 ? (
                        <p className="text-[12px] text-[#94A3B8] text-center py-2">
                          مفيش سلف أو خصومات مسجلة الشهر ده • No entries this month
                        </p>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {record.entries.map((entry) => (
                            <div
                              key={entry.id}
                              className="rounded-xl bg-[#0B0E14] border border-[#263042] px-3 py-2.5 flex items-center justify-between gap-2"
                            >
                              <div className="flex flex-col gap-0.5 min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span
                                    className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${
                                      entry.type === 'advance'
                                        ? 'bg-[#38BDF8]/15 border-[#38BDF8]/40 text-[#38BDF8]'
                                        : 'bg-[#DC2626]/15 border-[#DC2626]/40 text-red-300'
                                    }`}
                                  >
                                    {entry.type === 'advance' ? 'سلفة • Advance' : 'خصم • Deduction'}
                                  </span>
                                  <span className="ltr-num text-[11px] text-[#94A3B8] inline-flex items-center gap-1">
                                    <Calendar className="w-3 h-3" />
                                    {entry.date}
                                  </span>
                                </div>
                                {entry.note && (
                                  <span className="text-[12px] font-semibold text-[#E2E8F0] truncate">
                                    {entry.note}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <span className="ltr-num text-[14px] font-black text-amber-300">
                                  -{entry.amount} EGP
                                </span>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleDeleteEntry(record, entry.id)}
                                  title="Undo / Delete entry"
                                  aria-label="Delete entry"
                                  className="w-7 h-7 rounded-lg bg-[#141923] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Monthly Settlement Reset Button + Confirmation */}
                      {isConfirmingSettle ? (
                        <div className="rounded-xl bg-[#10221D] border border-[#10B981]/50 p-3 flex flex-col gap-2.5">
                          <BilingualLabel
                            ar={`تأكيد صرف ${netRemaining.toLocaleString('en-US')} EGP وتصفير السلف للشهر الجديد؟`}
                            en="Archive this month's summary and reset entries to 0?"
                            size="xs"
                            arClassName="text-[#10B981]"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              id={`payroll-confirm-settle-${record.id}`}
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSettleMonth(record)}
                              className="rounded-lg bg-[#10B981] hover:bg-emerald-600 text-[#0B0E14] py-2 px-3 text-[12px] font-black flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              )}
                              <span>تأكيد التصفير</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmSettleId(null)}
                              className="rounded-lg bg-[#0B0E14] border border-[#263042] text-[#CBD5E1] py-2 px-3 text-[12px] font-bold cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          id={`payroll-settle-btn-${record.id}`}
                          type="button"
                          onClick={() => setConfirmSettleId(record.id)}
                          className="w-full rounded-xl bg-[#10B981]/12 border border-[#10B981]/45 hover:bg-[#10B981]/20 py-2.5 px-3 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4 text-[#10B981] shrink-0" />
                          <BilingualLabel
                            ar="تصفير الشهر الجديد"
                            en="Mark Paid & Start New Month"
                            size="xs"
                            align="center"
                            arClassName="text-[#10B981]"
                            enClassName="text-emerald-200/80"
                          />
                        </button>
                      )}

                      {/* Past Settled Months Archive */}
                      {record.archives.length > 0 && (
                        <div className="flex flex-col gap-1.5 pt-1">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#94A3B8]">
                            <History className="w-3.5 h-3.5 text-[#38BDF8]" />
                            أرشيف الشهور السابقة • Settled Months
                          </span>
                          {record.archives.slice(0, 3).map((arch) => (
                            <div
                              key={arch.id}
                              className="rounded-lg bg-[#0B0E14]/70 border border-[#263042] px-3 py-1.5 flex items-center justify-between text-[11.5px]"
                            >
                              <span className="ltr-num text-[#94A3B8] font-semibold">
                                {arch.settledAt}
                              </span>
                              <span className="ltr-num font-extrabold text-[#10B981] inline-flex items-center gap-1">
                                <Banknote className="w-3 h-3" />
                                {arch.netPaid.toLocaleString('en-US')} EGP
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
