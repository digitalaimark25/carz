import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import {
  createEquipmentMaintenance,
  deleteEquipmentMaintenance,
  getMaintenanceDaysDiff,
  getMaintenanceStatus,
  rescheduleEquipmentMaintenance,
  updateEquipmentMaintenance,
} from '../../hooks/useEquipmentMaintenance';
import type {
  BilingualMessage,
  EquipmentMaintenanceItem,
  EquipmentMaintenanceStatus,
} from '../../types';

interface MaintenanceTabProps {
  items: EquipmentMaintenanceItem[];
  dueCount: number;
  todayKey: string;
  loading: boolean;
  onBack?: () => void;
}

const STATUS_PILL: Record<
  EquipmentMaintenanceStatus,
  { ar: string; en: string; className: string; icon: typeof AlertTriangle }
> = {
  overdue: {
    ar: 'متأخرة',
    en: 'Overdue',
    className: 'bg-[#DC2626]/20 border-[#DC2626]/55 text-red-300',
    icon: AlertTriangle,
  },
  due_soon: {
    ar: 'قريبة جداً',
    en: 'Due Soon',
    className: 'bg-amber-500/20 border-amber-400/55 text-amber-300',
    icon: Clock,
  },
  scheduled: {
    ar: 'مجدولة',
    en: 'Scheduled',
    className: 'bg-[#10B981]/15 border-[#10B981]/45 text-[#10B981]',
    icon: CheckCircle2,
  },
};

export function MaintenanceTab({
  items,
  dueCount,
  todayKey,
  loading,
  onBack,
}: MaintenanceTabProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EquipmentMaintenanceItem | null>(null);

  // Exact 4 required form fields
  const [equipmentName, setEquipmentName] = useState('');
  const [serviceType, setServiceType] = useState('');
  const [serviceDate, setServiceDate] = useState(todayKey);
  const [nextServiceDate, setNextServiceDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<BilingualMessage | null>(null);

  // Per-card quick renewal & delete confirmation
  const [renewingId, setRenewingId] = useState<string | null>(null);
  const [renewServiceDate, setRenewServiceDate] = useState(todayKey);
  const [renewNextDate, setRenewNextDate] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const openAddForm = () => {
    setEditingItem(null);
    setEquipmentName('');
    setServiceType('');
    setServiceDate(todayKey);
    setNextServiceDate('');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (item: EquipmentMaintenanceItem) => {
    setEditingItem(item);
    setEquipmentName(item.equipmentName);
    setServiceType(item.serviceType);
    setServiceDate(item.serviceDate);
    setNextServiceDate(item.nextServiceDate);
    setFormError(null);
    setRenewingId(null);
    setConfirmDeleteId(null);
    setFormOpen(true);
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!equipmentName.trim() || !serviceType.trim() || !serviceDate || !nextServiceDate) {
      setFormError({
        ar: 'يرجى ملء جميع الحقول الأربعة المطلوبة',
        en: 'Please fill in all 4 required fields',
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        equipmentName: equipmentName.trim(),
        serviceType: serviceType.trim(),
        serviceDate,
        nextServiceDate,
      };
      if (editingItem) {
        await updateEquipmentMaintenance(editingItem.id, payload);
      } else {
        await createEquipmentMaintenance(payload);
      }
      setFormOpen(false);
      setEditingItem(null);
    } catch (err) {
      console.error('[Carz Equipment] Save error:', err);
      setFormError({
        ar: 'حصلت مشكلة في الحفظ، جرب تاني',
        en: 'Could not save equipment — please retry',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const startRenew = (item: EquipmentMaintenanceItem) => {
    setRenewingId(item.id);
    setRenewServiceDate(todayKey);
    setRenewNextDate('');
    setConfirmDeleteId(null);
  };

  const handleRenewSubmit = async (e: FormEvent, itemId: string) => {
    e.preventDefault();
    if (!renewServiceDate || !renewNextDate) return;
    setBusyId(itemId);
    try {
      await rescheduleEquipmentMaintenance(itemId, renewServiceDate, renewNextDate);
      setRenewingId(null);
    } catch (err) {
      console.error('[Carz Equipment] Reschedule error:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (itemId: string) => {
    setBusyId(itemId);
    try {
      await deleteEquipmentMaintenance(itemId);
      setConfirmDeleteId(null);
    } catch (err) {
      console.error('[Carz Equipment] Delete error:', err);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header + Back + Add Equipment CTA */}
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
          <BilingualLabel ar="صيانة المعدات" en="Equipment Maintenance" size="lg" />
          {dueCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626]/20 border border-[#DC2626]/55 px-2.5 py-1 text-[11px] font-extrabold text-red-300">
              <AlertTriangle className="w-3.5 h-3.5 text-[#DC2626]" />
              <span className="ltr-num">{dueCount}</span>
            </span>
          )}
        </div>

        <button
          id="maint-add-btn"
          type="button"
          onClick={() => (formOpen ? setFormOpen(false) : openAddForm())}
          className="carz-btn-primary w-full sm:w-auto rounded-2xl py-3 px-4 flex items-center justify-center gap-2 cursor-pointer"
        >
          {formOpen ? (
            <X className="w-5 h-5 text-white shrink-0" />
          ) : (
            <Plus className="w-5 h-5 text-white shrink-0 stroke-[2.6]" />
          )}
          <BilingualLabel
            ar={formOpen ? 'إغلاق النموذج' : 'إضافة جهاز'}
            en={formOpen ? 'Close Form' : 'Add Equipment'}
            size="sm"
            enClassName="text-white/80"
          />
        </button>
      </div>

      {/* Add / Edit Equipment Form (Exact 4 Required Fields) */}
      {formOpen && (
        <form
          onSubmit={handleFormSubmit}
          className="carz-card rounded-2xl p-4 sm:p-5 border-[#38BDF8]/40 flex flex-col gap-4"
        >
          <BilingualLabel
            ar={editingItem ? 'تعديل بيانات الصيانة' : 'إضافة جهاز للصيانة الدورية'}
            en={editingItem ? 'Edit Equipment Maintenance' : 'Add Equipment Maintenance'}
            size="md"
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="maint-name">
              <BilingualLabel ar="اسم الجهاز *" en="Equipment Name" size="xs" />
            </label>
            <input
              id="maint-name"
              type="text"
              required
              value={equipmentName}
              onChange={(e) => setEquipmentName(e.target.value)}
              placeholder="مثال: ماكينة الضغط العالي / Pressure Washer #1"
              className="carz-input w-full rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="maint-service-type">
              <BilingualLabel ar="نوع الصيانة *" en="Type of Service" size="xs" />
            </label>
            <input
              id="maint-service-type"
              type="text"
              required
              value={serviceType}
              onChange={(e) => setServiceType(e.target.value)}
              placeholder="مثال: تغيير زيت وفلاتر / Oil & Filter Change"
              className="carz-input w-full rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="maint-service-date">
                <BilingualLabel ar="تاريخ الصيانة *" en="Service Date" size="xs" />
              </label>
              <input
                id="maint-service-date"
                type="date"
                required
                dir="ltr"
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
                className="carz-input ltr-num w-full rounded-xl px-3.5 py-2.5 text-[16px] font-bold text-left"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="maint-next-date">
                <BilingualLabel ar="موعد الصيانة القادمة *" en="Next Service Date" size="xs" />
              </label>
              <input
                id="maint-next-date"
                type="date"
                required
                dir="ltr"
                value={nextServiceDate}
                onChange={(e) => setNextServiceDate(e.target.value)}
                className="carz-input ltr-num w-full rounded-xl px-3.5 py-2.5 text-[16px] font-bold text-left"
              />
            </div>
          </div>

          {formError && (
            <div className="rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/40 px-3.5 py-2.5">
              <BilingualLabel
                ar={formError.ar}
                en={formError.en}
                size="xs"
                arClassName="text-red-300"
              />
            </div>
          )}

          <button
            id="maint-submit-btn"
            type="submit"
            disabled={submitting}
            className="carz-btn-primary w-full rounded-xl py-3.5 px-4 flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="w-5 h-5 animate-spin text-white" />}
            <BilingualLabel
              ar={editingItem ? 'حفظ التعديلات' : 'حفظ جدول الصيانة'}
              en={editingItem ? 'Save Changes' : 'Save Equipment'}
              size="sm"
              align="center"
              enClassName="text-white/80"
            />
          </button>
        </form>
      )}

      {/* Equipment List */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <BilingualLabel ar="جدول صيانة المعدات" en="Tracked Equipment" size="md" />
          <span className="ltr-num text-[12px] font-bold text-[#38BDF8]">
            {items.length} {items.length === 1 ? 'Machine' : 'Machines'}
          </span>
        </div>

        {loading ? (
          <div className="carz-card rounded-2xl p-10 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
          </div>
        ) : items.length === 0 ? (
          <div className="carz-card rounded-2xl p-10 text-center flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-[#0B0E14] border border-[#263042] flex items-center justify-center">
              <Wrench className="w-7 h-7 text-[#38BDF8]" />
            </div>
            <BilingualLabel
              ar="مفيش معدات مسجلة للصيانة لسه"
              en="No equipment maintenance records yet"
              size="md"
              align="center"
            />
            <button
              type="button"
              onClick={openAddForm}
              className="carz-btn-primary rounded-xl px-5 py-2.5 mt-1 cursor-pointer"
            >
              <BilingualLabel
                ar="إضافة أول جهاز"
                en="Add First Equipment"
                size="xs"
                align="center"
                enClassName="text-white/80"
              />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {items.map((item) => {
              const status = getMaintenanceStatus(item.nextServiceDate, todayKey);
              const daysDiff = getMaintenanceDaysDiff(item.nextServiceDate, todayKey);
              const pill = STATUS_PILL[status];
              const PillIcon = pill.icon;
              const isBusy = busyId === item.id;
              const isRenewing = renewingId === item.id;
              const isDeleting = confirmDeleteId === item.id;

              return (
                <article
                  key={item.id}
                  className={`rounded-2xl p-4 border flex flex-col gap-3.5 transition-all ${
                    status === 'overdue'
                      ? 'bg-[#1D1418] border-[#DC2626]/55'
                      : status === 'due_soon'
                        ? 'bg-[#1D1A12] border-amber-400/50'
                        : 'carz-card'
                  }`}
                >
                  {/* Top Row: Equipment Name + Status Pill */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <h3 className="text-[16px] font-black text-white leading-snug truncate">
                        {item.equipmentName}
                      </h3>
                      <span className="text-[13px] font-bold text-[#38BDF8]">
                        {item.serviceType}
                      </span>
                    </div>

                    <span
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold ${pill.className}`}
                    >
                      <PillIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{pill.ar}</span>
                    </span>
                  </div>

                  {/* Dates Grid */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-[#0B0E14] border border-[#263042] px-3 py-2 flex flex-col gap-0.5">
                      <span className="text-[10.5px] font-bold text-[#94A3B8]">
                        آخر صيانة • Last Service
                      </span>
                      <span className="ltr-num text-[13px] font-extrabold text-white inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#94A3B8]" />
                        {item.serviceDate}
                      </span>
                    </div>

                    <div
                      className={`rounded-xl bg-[#0B0E14] border px-3 py-2 flex flex-col gap-0.5 ${
                        status === 'overdue'
                          ? 'border-[#DC2626]/50'
                          : status === 'due_soon'
                            ? 'border-amber-400/50'
                            : 'border-[#263042]'
                      }`}
                    >
                      <span className="text-[10.5px] font-bold text-[#94A3B8]">
                        القادمة • Next Due
                      </span>
                      <span
                        className={`ltr-num text-[13px] font-extrabold inline-flex items-center gap-1 ${
                          status === 'overdue'
                            ? 'text-red-300'
                            : status === 'due_soon'
                              ? 'text-amber-300'
                              : 'text-[#10B981]'
                        }`}
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        {item.nextServiceDate}
                      </span>
                      {daysDiff !== null && (
                        <span dir="ltr" className="text-[10px] text-[#94A3B8]/80">
                          {daysDiff < 0
                            ? `${Math.abs(daysDiff)}d overdue`
                            : daysDiff === 0
                              ? 'Due today'
                              : `In ${daysDiff}d`}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Inline Complete & Reschedule Form */}
                  {isRenewing ? (
                    <form
                      onSubmit={(e) => void handleRenewSubmit(e, item.id)}
                      className="rounded-xl bg-[#0B0E14] border border-[#38BDF8]/45 p-3 flex flex-col gap-2.5"
                    >
                      <BilingualLabel
                        ar="تسجيل صيانة اليوم وتحديد الموعد القادم"
                        en="Log Service & Pick Next Date"
                        size="xs"
                        arClassName="text-[#38BDF8]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-bold text-[#94A3B8]">
                            تاريخ الصيانة
                          </span>
                          <input
                            type="date"
                            required
                            dir="ltr"
                            value={renewServiceDate}
                            onChange={(e) => setRenewServiceDate(e.target.value)}
                            className="carz-input ltr-num rounded-lg px-2 py-1.5 text-[13px] font-bold"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-bold text-[#94A3B8]">
                            الموعد القادم *
                          </span>
                          <input
                            type="date"
                            required
                            dir="ltr"
                            value={renewNextDate}
                            onChange={(e) => setRenewNextDate(e.target.value)}
                            className="carz-input ltr-num rounded-lg px-2 py-1.5 text-[13px] font-bold border-[#38BDF8]/50"
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={isBusy || !renewNextDate}
                          className="flex-1 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-[#0B0E14] py-2 px-3 text-[12px] font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          )}
                          <span>حفظ الموعد الجديد</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenewingId(null)}
                          className="rounded-lg bg-[#141923] border border-[#263042] text-[#94A3B8] hover:text-white px-3 py-2 text-[12px] font-bold cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    </form>
                  ) : isDeleting ? (
                    <div className="rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/45 p-3 flex items-center justify-between gap-2">
                      <BilingualLabel
                        ar="حذف سجل الجهاز؟"
                        en="Delete equipment?"
                        size="xs"
                        arClassName="text-red-300"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(item.id)}
                          className="rounded-lg bg-[#DC2626] text-white px-3 py-1.5 text-[12px] font-bold cursor-pointer"
                        >
                          حذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg bg-[#0B0E14] border border-[#263042] text-[#CBD5E1] px-3 py-1.5 text-[12px] font-bold cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Action Row: Complete & Reschedule + Edit + Delete */
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        id={`maint-renew-${item.id}`}
                        type="button"
                        onClick={() => startRenew(item)}
                        className="flex-1 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/45 hover:bg-[#38BDF8]/25 text-[#38BDF8] py-2.5 px-3 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4 shrink-0" />
                        <span className="inline-flex flex-col items-start text-start">
                          <span className="text-[12.5px] font-extrabold leading-tight">
                            تسجيل صيانة جديدة
                          </span>
                          <span dir="ltr" className="text-[9.5px] opacity-80 leading-tight">
                            Complete & Reschedule
                          </span>
                        </span>
                      </button>

                      <button
                        id={`maint-edit-${item.id}`}
                        type="button"
                        onClick={() => openEditForm(item)}
                        aria-label={`Edit ${item.equipmentName}`}
                        className="w-10 h-11 rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#38BDF8]/60 text-[#CBD5E1] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      <button
                        id={`maint-delete-${item.id}`}
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(item.id);
                          setRenewingId(null);
                        }}
                        aria-label={`Delete ${item.equipmentName}`}
                        className="w-10 h-11 rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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
