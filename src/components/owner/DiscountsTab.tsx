import { useState, type FormEvent } from 'react';
import { Banknote, Loader2, Percent, Plus, Tag, Trash2 } from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import {
  createDiscount,
  deleteDiscount,
  normalizePromoCode,
  toggleDiscountActive,
} from '../../hooks/useDiscounts';
import type { BilingualMessage, Discount, DiscountType } from '../../types';

interface DiscountsTabProps {
  discounts: Discount[];
  loading: boolean;
}

export function DiscountsTab({ discounts, loading }: DiscountsTabProps) {
  const [code, setCode] = useState('');
  const [type, setType] = useState<DiscountType>('percent');
  const [value, setValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<BilingualMessage | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalized = normalizePromoCode(code);
    const numValue = Number(value);

    if (!normalized) {
      setError({ ar: 'اكتب كود الخصم الأول', en: 'Enter a promo code' });
      return;
    }
    if (!Number.isFinite(numValue) || numValue <= 0) {
      setError({ ar: 'اكتب قيمة خصم صحيحة', en: 'Enter a valid discount value' });
      return;
    }
    if (type === 'percent' && numValue > 100) {
      setError({
        ar: 'نسبة الخصم لازم تكون بين 1% و 100%',
        en: 'Percentage must be between 1% and 100%',
      });
      return;
    }

    setSubmitting(true);
    try {
      await createDiscount({ code: normalized, type, value: numValue });
      setCode('');
      setValue('');
    } catch (err) {
      if (err instanceof Error && err.message === 'DUPLICATE_CODE') {
        setError({
          ar: 'الكود ده موجود بالفعل',
          en: 'Promo code already exists',
        });
      } else {
        setError({
          ar: 'حصلت مشكلة، جرب تاني',
          en: 'Could not create promo code',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (item: Discount) => {
    setBusyId(item.id);
    try {
      await toggleDiscountActive(item.id, !item.active);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteDiscount(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <BilingualLabel ar="أكواد الخصم والعروض" en="Discounts & Promo Codes" size="lg" />

      {/* Create Promo Code Card */}
      <form onSubmit={handleCreate} className="carz-card rounded-2xl p-4 flex flex-col gap-3.5">
        <BilingualLabel ar="إضافة كود خصم جديد" en="Create Promo Code" size="md" />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <BilingualLabel ar="الكود" en="Promo Code" size="xs" />
            <input
              id="discount-code-input"
              type="text"
              dir="ltr"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="CARZ20"
              className="carz-input w-full rounded-xl px-3.5 py-2.5 text-[16px] font-black uppercase tracking-wider text-left"
              required
            />
          </div>

          <div className="flex flex-col gap-1">
            <BilingualLabel
              ar={type === 'percent' ? 'نسبة الخصم (%)' : 'قيمة الخصم (EGP)'}
              en={type === 'percent' ? 'Percent Off (%)' : 'Fixed Amount (EGP)'}
              size="xs"
            />
            <input
              id="discount-value-input"
              type="number"
              min={1}
              max={type === 'percent' ? 100 : undefined}
              inputMode="numeric"
              dir="ltr"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={type === 'percent' ? '20' : '50'}
              className="carz-input ltr-num w-full rounded-xl px-3.5 py-2.5 text-[16px] font-bold text-left"
              required
            />
          </div>
        </div>

        {/* Type Selector: Percent vs Fixed EGP */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setType('percent')}
            className={`rounded-xl py-2.5 px-3 border flex items-center justify-center gap-2 cursor-pointer ${
              type === 'percent'
                ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-[#38BDF8]'
                : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8]'
            }`}
          >
            <Percent className="w-4 h-4" />
            <BilingualLabel ar="نسبة مئوية" en="Percent %" size="xs" />
          </button>

          <button
            type="button"
            onClick={() => setType('fixed')}
            className={`rounded-xl py-2.5 px-3 border flex items-center justify-center gap-2 cursor-pointer ${
              type === 'fixed'
                ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-[#38BDF8]'
                : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8]'
            }`}
          >
            <Banknote className="w-4 h-4" />
            <BilingualLabel ar="مبلغ ثابت" en="Fixed EGP" size="xs" />
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/40 px-3 py-2">
            <BilingualLabel
              ar={error.ar}
              en={error.en}
              size="xs"
              arClassName="text-red-300"
            />
          </div>
        )}

        <button
          id="create-discount-btn"
          type="submit"
          disabled={submitting}
          className="carz-btn-primary w-full rounded-xl py-3 px-4 flex items-center justify-center gap-2 cursor-pointer"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin text-white" />
          ) : (
            <Plus className="w-4 h-4 text-white stroke-[2.5]" />
          )}
          <BilingualLabel
            ar="إضافة كود الخصم"
            en="Add Promo Code"
            size="sm"
            align="center"
            enClassName="text-white/80"
          />
        </button>
      </form>

      {/* Active & Inactive Promo Codes List */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <BilingualLabel ar="الأكواد الحالية" en="Existing Codes" size="md" />
          <span className="ltr-num text-[12px] font-bold text-[#38BDF8]">
            {discounts.length} Codes
          </span>
        </div>

        {loading ? (
          <div className="carz-card rounded-2xl p-8 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
          </div>
        ) : discounts.length === 0 ? (
          <div className="carz-card rounded-2xl p-8 text-center flex flex-col items-center gap-2">
            <Tag className="w-7 h-7 text-[#94A3B8]/50" />
            <BilingualLabel
              ar="لسه مفيش أكواد خصم"
              en="No promo codes created yet"
              size="sm"
              align="center"
              arClassName="text-[#94A3B8]"
            />
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {discounts.map((item) => {
              const isBusy = busyId === item.id;
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl p-4 border flex items-center justify-between gap-3 ${
                    item.active ? 'carz-card' : 'bg-[#0E121B] border-[#1E2738] opacity-65'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                        item.active
                          ? 'bg-[#38BDF8]/15 border-[#38BDF8]/40 text-[#38BDF8]'
                          : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8]'
                      }`}
                    >
                      <Tag className="w-5 h-5" />
                    </div>

                    <div className="flex flex-col min-w-0">
                      <span className="ltr-num text-[16px] font-black text-white tracking-wider truncate">
                        {item.code}
                      </span>
                      <span className="ltr-num text-[12px] font-bold text-[#10B981]">
                        {item.type === 'percent'
                          ? `${item.value}% OFF`
                          : `${item.value} EGP OFF`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggle(item)}
                      className={`rounded-xl border px-3 py-1.5 text-[12px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                        item.active
                          ? 'bg-[#10B981]/15 border-[#10B981]/45 text-[#10B981]'
                          : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8]'
                      }`}
                    >
                      {item.active ? 'مفعل' : 'متوقف'}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Delete ${item.code}`}
                      className="w-9 h-9 rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/40 hover:bg-[#DC2626]/25 text-[#DC2626] flex items-center justify-center cursor-pointer disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
