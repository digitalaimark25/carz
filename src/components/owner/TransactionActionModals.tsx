import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  Coffee,
  Loader2,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import { ownerDeleteBooking, ownerUpdateBookingTransaction } from '../../hooks/useBookings';
import { ownerDeleteCafeOrder, ownerUpdateCafeOrderTransaction } from '../../hooks/useCafe';
import { CAIRO_TIMEZONE, getCairoDayBoundaryMs } from '../../lib/storeInfo';
import type {
  BilingualMessage,
  BookingSource,
  CafeAppPaymentOption,
  CafeOrderSource,
  PaymentMethod,
} from '../../types';

export interface EditableTransaction {
  rowKey: string; // e.g. 'wash-<id>' or 'cafe-<id>'
  docId: string;
  department: 'car_wash' | 'cafe';
  departmentAr: string;
  departmentEn: string;
  source: BookingSource | CafeOrderSource;
  customerName: string;
  assignedStaffName: string;
  paymentMethod: PaymentMethod | null;
  paymentOption: CafeAppPaymentOption | null;
  amount: number;
  timestampMs: number;
  dateTimeLabel: string;
}

function toCairoDateTimeLocalInput(ms: number): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: CAIRO_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(new Date(ms));
  const pick = (t: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === t)?.value ?? '';
  let hour = pick('hour');
  if (hour === '24') hour = '00';
  return `${pick('year')}-${pick('month')}-${pick('day')}T${hour}:${pick('minute')}`;
}

function parseCairoDateTimeLocalInput(val: string): Date | null {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(val.trim());
  if (!match) return null;
  const dateKey = match[1];
  const hour = Number(match[2]);
  const minute = Number(match[3]);
  const dayStartMs = getCairoDayBoundaryMs(dateKey, false);
  return new Date(dayStartMs + (hour * 60 + minute) * 60_000);
}

interface EditTransactionModalProps {
  transaction: EditableTransaction;
  staffSuggestions: string[];
  onSaved: () => void;
  onClose: () => void;
}

export function EditTransactionModal({
  transaction,
  staffSuggestions,
  onSaved,
  onClose,
}: EditTransactionModalProps) {
  const isWash = transaction.department === 'car_wash';
  const initialDateTimeStr = toCairoDateTimeLocalInput(transaction.timestampMs);

  const [amountInput, setAmountInput] = useState(String(transaction.amount));
  const [customerName, setCustomerName] = useState(transaction.customerName);
  const [assignedStaffName, setAssignedStaffName] = useState(
    transaction.assignedStaffName === '—' ? '' : transaction.assignedStaffName
  );
  const [source, setSource] = useState<string>(transaction.source);
  const [paymentChoice, setPaymentChoice] = useState<string>(() => {
    if (!isWash && transaction.paymentOption === 'add_to_wash_bill') return 'wash_bill';
    return transaction.paymentMethod ?? 'cash';
  });
  const [dateTimeInput, setDateTimeInput] = useState(initialDateTimeStr);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<BilingualMessage | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountInput);
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      setError({
        ar: 'يجب إدخال مبلغ صحيح (0 أو أكثر)',
        en: 'Enter a valid amount (0 or greater)',
      });
      return;
    }

    const timestampChanged = dateTimeInput !== initialDateTimeStr;
    const parsedTimestamp = timestampChanged
      ? parseCairoDateTimeLocalInput(dateTimeInput)
      : null;

    setSaving(true);
    setError(null);
    try {
      if (isWash) {
        const payMethod: PaymentMethod =
          paymentChoice === 'instapay' || paymentChoice === 'vodafone_cash'
            ? paymentChoice
            : 'cash';
        await ownerUpdateBookingTransaction(transaction.docId, {
          totalPrice: numericAmount,
          paymentMethod: payMethod,
          customerName,
          source:
            source === 'online_booking' || source === 'service_center'
              ? source
              : 'walk_in',
          assignedStaffName,
          timestamp: parsedTimestamp,
        });
      } else {
        const isWashBill = paymentChoice === 'wash_bill';
        const payMethod: PaymentMethod | null = isWashBill
          ? null
          : paymentChoice === 'instapay' || paymentChoice === 'vodafone_cash'
            ? paymentChoice
            : 'cash';
        const payOption: CafeAppPaymentOption | null = isWashBill
          ? 'add_to_wash_bill'
          : source === 'app'
            ? 'cash_lounge'
            : null;
        await ownerUpdateCafeOrderTransaction(transaction.docId, {
          totalAmount: numericAmount,
          paymentMethod: payMethod,
          paymentOption: payOption,
          customerName,
          orderSource: source === 'app' ? 'app' : 'pos',
          assignedStaffName,
          timestamp: parsedTimestamp,
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      console.error('[Carz Owner] Edit transaction failed:', err);
      setError({
        ar: 'تعذر حفظ التعديلات، تأكد من الاتصال وصلاحيات المالك',
        en: 'Could not save changes — check connection and owner permissions',
      });
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => !saving && onClose()}
    >
      <form
        id="owner-edit-transaction-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Edit transaction"
        onSubmit={(e) => void handleSave(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[90dvh] rounded-t-3xl sm:rounded-3xl bg-[#141923] border border-[#38BDF8]/45 flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="shrink-0 px-5 py-4 border-b border-[#263042] flex items-center justify-between gap-3 bg-[#101826]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/40 text-[#38BDF8] flex items-center justify-center shrink-0">
              <Pencil className="w-4 h-4" />
            </div>
            <BilingualLabel
              ar={`تعديل عملية ${isWash ? 'مغسلة' : 'كافيه'}`}
              en={`Edit ${isWash ? 'Car Wash' : 'Cafe'} Transaction`}
              size="md"
            />
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-xl bg-[#0B0E14] border border-[#263042] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form */}
        <div className="flex-1 min-h-0 app-scroll px-5 py-4 flex flex-col gap-4">
          {/* Amount & Payment Method */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-bold text-[#94A3B8]">
                المبلغ (جنيه) • Amount (EGP)
              </span>
              <input
                id="edit-tx-amount"
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                required
                dir="ltr"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="carz-input rounded-xl px-3.5 py-2.5 text-[16px] font-black ltr-num"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-bold text-[#94A3B8]">
                طريقة الدفع • Payment Method
              </span>
              <select
                id="edit-tx-payment"
                value={paymentChoice}
                onChange={(e) => setPaymentChoice(e.target.value)}
                className="carz-input rounded-xl px-3 py-2.5 text-[16px] font-bold"
              >
                <option value="cash" className="bg-[#0B0E14] text-white">
                  كاش • Cash
                </option>
                <option value="instapay" className="bg-[#0B0E14] text-white">
                  إنستاباي • InstaPay
                </option>
                <option value="vodafone_cash" className="bg-[#0B0E14] text-white">
                  فودافون كاش • Vodafone Cash
                </option>
                {!isWash && (
                  <option value="wash_bill" className="bg-[#0B0E14] text-white">
                    حساب الغسلة • Wash Bill
                  </option>
                )}
              </select>
            </label>
          </div>

          {/* Source / Channel */}
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-bold text-[#94A3B8]">
              المصدر • Source / Channel
            </span>
            <select
              id="edit-tx-source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="carz-input rounded-xl px-3 py-2.5 text-[16px] font-bold"
            >
              {isWash ? (
                <>
                  <option value="online_booking" className="bg-[#0B0E14] text-white">
                    أونلاين • Online Booking
                  </option>
                  <option value="walk_in" className="bg-[#0B0E14] text-white">
                    عميل مباشر • Walk-in
                  </option>
                  <option value="service_center" className="bg-[#0B0E14] text-white">
                    مركز الصيانة • Service Center
                  </option>
                </>
              ) : (
                <>
                  <option value="app" className="bg-[#0B0E14] text-white">
                    تطبيق • App
                  </option>
                  <option value="pos" className="bg-[#0B0E14] text-white">
                    كاشير • POS
                  </option>
                </>
              )}
            </select>
          </label>

          {/* Customer Name & Assigned Staff */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-bold text-[#94A3B8]">
                اسم العميل • Customer Name
              </span>
              <input
                id="edit-tx-customer"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                maxLength={80}
                className="carz-input rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-bold text-[#94A3B8]">
                الموظف المسؤول • Assigned Staff
              </span>
              <input
                id="edit-tx-staff"
                type="text"
                list="owner-edit-tx-staff-list"
                value={assignedStaffName}
                onChange={(e) => setAssignedStaffName(e.target.value)}
                placeholder="اختياري • Optional"
                maxLength={80}
                className="carz-input rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
              />
              {staffSuggestions.length > 0 && (
                <datalist id="owner-edit-tx-staff-list">
                  {staffSuggestions.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              )}
            </label>
          </div>

          {/* Transaction Date & Time (Africa/Cairo) */}
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-bold text-[#94A3B8]">
              تاريخ ووقت العملية (القاهرة) • Date &amp; Time (Cairo)
            </span>
            <input
              id="edit-tx-datetime"
              type="datetime-local"
              dir="ltr"
              value={dateTimeInput}
              onChange={(e) => setDateTimeInput(e.target.value)}
              className="carz-input rounded-xl px-3.5 py-2.5 text-[16px] font-bold ltr-num"
            />
          </label>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/40 px-3.5 py-2.5"
            >
              <BilingualLabel
                ar={error.ar}
                en={error.en}
                size="xs"
                arClassName="text-red-300"
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-5 py-4 border-t border-[#263042] bg-[#141923] flex items-center gap-2.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            id="edit-tx-save-btn"
            type="submit"
            disabled={saving}
            className="flex-1 rounded-xl bg-[#10B981] hover:bg-emerald-500 disabled:opacity-55 text-[#0B0E14] py-3 px-4 flex items-center justify-center gap-2 font-black text-[14px] transition-colors cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>حفظ التعديلات • Save Changes</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl bg-[#0B0E14] border border-[#263042] text-[#CBD5E1] hover:text-white px-4 py-3 font-bold text-[13.5px] cursor-pointer"
          >
            إلغاء
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}

interface DeleteTransactionModalProps {
  transaction: EditableTransaction;
  onDeleted: () => void;
  onClose: () => void;
}

export function DeleteTransactionModal({
  transaction,
  onDeleted,
  onClose,
}: DeleteTransactionModalProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<BilingualMessage | null>(null);
  const isWash = transaction.department === 'car_wash';

  const handleConfirmDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      if (isWash) {
        await ownerDeleteBooking(transaction.docId);
      } else {
        await ownerDeleteCafeOrder(transaction.docId);
      }
      onDeleted();
      onClose();
    } catch (err) {
      console.error('[Carz Owner] Delete transaction failed:', err);
      setError({
        ar: 'تعذر حذف العملية، تأكد من صلاحيات المالك',
        en: 'Could not delete transaction — check owner permissions',
      });
    } finally {
      setDeleting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => !deleting && onClose()}
    >
      <div
        id="owner-delete-transaction-modal"
        role="alertdialog"
        aria-modal="true"
        aria-label="Confirm delete transaction"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-[#181113] border border-[#DC2626]/60 overflow-hidden shadow-2xl flex flex-col"
      >
        <div className="px-5 pt-5 pb-4 flex flex-col items-center text-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#DC2626]/20 border border-[#DC2626]/50 text-red-400 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>

          <BilingualLabel
            ar="حذف العملية نهائياً"
            en="Delete Transaction Permanently"
            size="lg"
            align="center"
            arClassName="text-red-300"
          />

          <div className="flex flex-col gap-1">
            <p className="text-[13px] font-bold text-[#F1F5F9] leading-relaxed">
              هل أنت متأكد من حذف هذه العملية نهائياً؟ سيتم إعادة حساب إجمالي الإيرادات فوراً.
            </p>
            <p dir="ltr" className="text-[11.5px] text-red-200/80 leading-snug">
              Are you sure you want to permanently delete this transaction? Revenue totals
              will be recalculated immediately.
            </p>
          </div>

          {/* Transaction Summary Card */}
          <div className="w-full rounded-2xl bg-[#0B0E14] border border-[#263042] p-3.5 text-start flex flex-col gap-2 text-[12.5px]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-white">
                {isWash ? (
                  <Car className="w-3.5 h-3.5 text-[#38BDF8]" />
                ) : (
                  <Coffee className="w-3.5 h-3.5 text-amber-300" />
                )}
                {transaction.departmentAr} • {transaction.departmentEn}
              </span>
              <span className="ltr-num font-black text-[#10B981]">
                {transaction.amount.toLocaleString('en-US')} EGP
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-[12px] text-[#CBD5E1]">
              <span className="font-semibold truncate">{transaction.customerName}</span>
              <span className="ltr-num text-[#94A3B8] shrink-0">
                {transaction.dateTimeLabel}
              </span>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="w-full rounded-xl bg-[#DC2626]/15 border border-[#DC2626]/45 px-3 py-2"
            >
              <BilingualLabel
                ar={error.ar}
                en={error.en}
                size="xs"
                arClassName="text-red-300"
              />
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-[#263042] bg-[#120D0F] flex items-center gap-2.5">
          <button
            id="delete-tx-confirm-btn"
            type="button"
            disabled={deleting}
            onClick={() => void handleConfirmDelete()}
            className="flex-1 rounded-xl bg-[#DC2626] hover:bg-red-500 disabled:opacity-55 text-white py-3 px-4 flex items-center justify-center gap-2 font-black text-[13.5px] transition-colors cursor-pointer"
          >
            {deleting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Trash2 className="w-4 h-4" />
            )}
            <span>تأكيد الحذف • Confirm Delete</span>
          </button>

          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="rounded-xl bg-[#0B0E14] border border-[#263042] text-[#CBD5E1] hover:text-white px-4 py-3 font-bold text-[13.5px] cursor-pointer"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
