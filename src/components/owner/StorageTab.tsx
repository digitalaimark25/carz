import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Banknote,
  Box,
  Check,
  Droplets,
  Loader2,
  Minus,
  Package,
  Pencil,
  Plus,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import {
  createInventoryItem,
  deleteInventoryItem,
  setInventoryPrice,
  setInventoryQuantity,
} from '../../hooks/useInventory';
import type { BilingualMessage, InventoryItem } from '../../types';

interface StorageTabProps {
  items: InventoryItem[];
  lowStockCount: number;
  loading: boolean;
}

type MaterialType = 'liquid' | 'solid' | 'gas';

const MATERIAL_TYPE_CONFIG: Record<
  MaterialType,
  {
    ar: string;
    en: string;
    icon: typeof Droplets;
    defaultUnit: string;
    presets: Array<{ value: string; ar: string; en: string }>;
  }
> = {
  liquid: {
    ar: 'سائل',
    en: 'Liquid',
    icon: Droplets,
    defaultUnit: 'Liters',
    presets: [
      { value: 'Liters', ar: 'لتر', en: 'Liters' },
      { value: 'Bottles', ar: 'عبوة', en: 'Bottles' },
    ],
  },
  solid: {
    ar: 'صلب / قطع',
    en: 'Solid / Pieces',
    icon: Box,
    defaultUnit: 'Pieces',
    presets: [
      { value: 'Pieces', ar: 'قطعة', en: 'Pieces' },
      { value: 'Kg', ar: 'كيلو', en: 'Kg' },
      { value: 'Boxes', ar: 'علبة', en: 'Boxes' },
      { value: 'Packs', ar: 'عبوة', en: 'Packs' },
    ],
  },
  gas: {
    ar: 'غاز',
    en: 'Gas',
    icon: Wind,
    defaultUnit: 'Cylinders',
    presets: [
      { value: 'Cylinders', ar: 'أسطوانة', en: 'Cylinders' },
      { value: 'Kg', ar: 'كيلو', en: 'Kg' },
      { value: 'Liters', ar: 'لتر', en: 'Liters' },
    ],
  },
};

function getArabicUnitLabel(unit: string): string {
  const normalized = unit.trim().toLowerCase();
  if (normalized === 'liters' || normalized === 'liter') return 'لتر';
  if (normalized === 'bottles' || normalized === 'bottle') return 'عبوة';
  if (normalized === 'pieces' || normalized === 'piece') return 'قطعة';
  if (normalized === 'kg' || normalized === 'kilograms') return 'كيلو';
  if (normalized === 'boxes' || normalized === 'box') return 'علبة';
  if (normalized === 'packs' || normalized === 'pack') return 'عبوة';
  if (normalized === 'cylinders' || normalized === 'cylinder') return 'أسطوانة';
  return unit.trim() || 'وحدة';
}

export function StorageTab({ items, lowStockCount, loading }: StorageTabProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [materialType, setMaterialType] = useState<MaterialType>('liquid');
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('10');
  const [totalPriceInput, setTotalPriceInput] = useState('');
  const [unit, setUnit] = useState('Liters');
  const [minThreshold, setMinThreshold] = useState('2');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<BilingualMessage | null>(null);

  // Per-item busy, inline quantity/total-price editing, and delete confirmation states
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingQtyId, setEditingQtyId] = useState<string | null>(null);
  const [editingQtyValue, setEditingQtyValue] = useState('');
  const [editingTotalId, setEditingTotalId] = useState<string | null>(null);
  const [editingTotalValue, setEditingTotalValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const totalInventoryValue = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity * item.price, 0),
    [items]
  );

  // Live preview of auto-calculated unit/liter price while adding a new item
  const previewUnitPrice = useMemo(() => {
    const q = Number(quantity);
    const total = Number(totalPriceInput);
    if (!Number.isFinite(q) || q <= 0 || !Number.isFinite(total) || total < 0 || totalPriceInput.trim() === '') {
      return null;
    }
    return Math.round((total / q) * 100) / 100;
  }, [quantity, totalPriceInput]);

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError({ ar: 'اكتب اسم الصنف الأول', en: 'Please enter an item name' });
      return;
    }

    const parsedQty = Number(quantity);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setFormError({
        ar: 'اكتب كمية أكبر من 0 لحساب سعر الوحدة',
        en: 'Enter a quantity greater than 0 to calculate unit price',
      });
      return;
    }

    const parsedTotal = Number(totalPriceInput);
    if (totalPriceInput.trim() === '' || !Number.isFinite(parsedTotal) || parsedTotal < 0) {
      setFormError({
        ar: 'اكتب السعر الإجمالي بالجنيه (0 أو أكثر)',
        en: 'Enter a valid total price in EGP (0 or more)',
      });
      return;
    }

    const calculatedUnitPrice = Math.round((parsedTotal / parsedQty) * 100) / 100;
    const parsedThreshold = minThreshold.trim() === '' ? 2 : Number(minThreshold);

    setSubmitting(true);
    try {
      await createInventoryItem({
        name: name.trim(),
        quantity: parsedQty,
        price: calculatedUnitPrice,
        unit: unit.trim() || 'unit',
        minThreshold: Number.isFinite(parsedThreshold) ? Math.max(0, parsedThreshold) : 2,
      });
      setName('');
      setQuantity('10');
      setTotalPriceInput('');
      setUnit('Liters');
      setMinThreshold('2');
      setFormOpen(false);
    } catch (err) {
      console.error('[Carz Inventory] Failed adding item:', err);
      setFormError({
        ar: 'حصلت مشكلة في إضافة الصنف، جرب تاني',
        en: 'Could not add item — please check permissions and retry',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleStep = async (item: InventoryItem, delta: number) => {
    const nextQty = Math.max(0, Math.round((item.quantity + delta) * 100) / 100);
    setBusyId(item.id);
    try {
      await setInventoryQuantity(item.id, nextQty);
    } catch (err) {
      console.error('[Carz Inventory] Failed updating quantity:', err);
    } finally {
      setBusyId(null);
    }
  };

  const startInlineEditQty = (item: InventoryItem) => {
    setEditingQtyId(item.id);
    setEditingQtyValue(String(item.quantity));
    setEditingTotalId(null);
    setConfirmDeleteId(null);
  };

  const saveInlineEditQty = async (item: InventoryItem) => {
    const parsed = Number(editingQtyValue);
    setEditingQtyId(null);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed === item.quantity) return;

    setBusyId(item.id);
    try {
      await setInventoryQuantity(item.id, parsed);
    } catch (err) {
      console.error('[Carz Inventory] Failed saving custom quantity:', err);
    } finally {
      setBusyId(null);
    }
  };

  const startInlineEditTotal = (item: InventoryItem) => {
    const currentTotal = Math.round(item.quantity * item.price * 100) / 100;
    setEditingTotalId(item.id);
    setEditingTotalValue(String(currentTotal));
    setEditingQtyId(null);
    setConfirmDeleteId(null);
  };

  const saveInlineEditTotal = async (item: InventoryItem) => {
    const parsedTotal = Number(editingTotalValue);
    setEditingTotalId(null);
    if (
      editingTotalValue.trim() === '' ||
      !Number.isFinite(parsedTotal) ||
      parsedTotal < 0 ||
      item.quantity <= 0
    ) {
      return;
    }

    const nextUnitPrice = Math.round((parsedTotal / item.quantity) * 100) / 100;
    if (nextUnitPrice === item.price) return;

    setBusyId(item.id);
    try {
      await setInventoryPrice(item.id, nextUnitPrice);
    } catch (err) {
      console.error('[Carz Inventory] Failed saving recalculated unit price:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (itemId: string) => {
    setBusyId(itemId);
    try {
      await deleteInventoryItem(itemId);
      setConfirmDeleteId(null);
    } catch (err) {
      console.error('[Carz Inventory] Failed deleting item:', err);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header + Add New Item CTA */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <BilingualLabel ar="إدارة المخزون" en="Storage Management" size="lg" />
          {lowStockCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626]/15 border border-[#DC2626]/45 px-2.5 py-1 text-[11px] font-extrabold text-red-300">
              <AlertTriangle className="w-3.5 h-3.5 text-[#DC2626]" />
              <span className="ltr-num">{lowStockCount}</span> منخفض
            </span>
          )}
        </div>

        <button
          id="storage-toggle-add-btn"
          type="button"
          onClick={() => {
            setFormOpen((prev) => !prev);
            setFormError(null);
          }}
          className="carz-btn-primary w-full sm:w-auto rounded-2xl py-3 px-4 flex items-center justify-center gap-2 cursor-pointer"
        >
          {formOpen ? (
            <X className="w-5 h-5 text-white shrink-0" />
          ) : (
            <Plus className="w-5 h-5 text-white shrink-0 stroke-[2.6]" />
          )}
          <BilingualLabel
            ar={formOpen ? 'إغلاق النموذج' : 'إضافة صنف جديد'}
            en={formOpen ? 'Close Form' : 'Add New Item'}
            size="sm"
            enClassName="text-white/80"
          />
        </button>
      </div>

      {/* Storage Summary Header: Total Inventory Value & Tracked Materials */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl p-4 bg-[#10221D] border border-[#10B981]/45 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <BilingualLabel
              ar="إجمالي قيمة المخزون"
              en="Total Inventory Value"
              size="sm"
              arClassName="text-[#10B981]"
            />
            <span className="ltr-num text-[26px] font-black text-white leading-tight mt-0.5">
              {Math.round(totalInventoryValue).toLocaleString('en-US')}{' '}
              <span className="text-[13px] font-bold text-[#10B981]">EGP</span>
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 text-[#10B981] flex items-center justify-center shrink-0">
            <Banknote className="w-5 h-5" />
          </div>
        </div>

        <div className="carz-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <BilingualLabel ar="الخامات المسجلة" en="Tracked Materials" size="sm" />
            <span className="ltr-num text-[26px] font-black text-white leading-tight mt-0.5">
              {items.length}{' '}
              <span className="text-[13px] font-bold text-[#94A3B8]">
                {items.length === 1 ? 'Item' : 'Items'}
              </span>
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/35 text-[#38BDF8] flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
        </div>
      </section>

      {/* Add New Material Form */}
      {formOpen && (
        <form
          onSubmit={handleAddSubmit}
          className="carz-card rounded-2xl p-4 sm:p-5 border-[#38BDF8]/40 flex flex-col gap-4"
        >
          <BilingualLabel ar="إضافة خامة أو صنف جديد" en="Add New Material" size="md" />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="inv-name">
              <BilingualLabel ar="اسم الصنف *" en="Item Name (Required)" size="xs" />
            </label>
            <input
              id="inv-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: صابون فوم / Foam Soap"
              className="carz-input w-full rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
            />
          </div>

          {/* Material Type Selector: Liquid / Solid & Pieces / Gas */}
          <div className="flex flex-col gap-2">
            <BilingualLabel ar="نوع الصنف *" en="Material Type" size="xs" />
            <div className="grid grid-cols-3 gap-2">
              {(['liquid', 'solid', 'gas'] as const).map((typeKey) => {
                const cfg = MATERIAL_TYPE_CONFIG[typeKey];
                const Icon = cfg.icon;
                const active = materialType === typeKey;
                return (
                  <button
                    key={typeKey}
                    id={`inv-type-${typeKey}`}
                    type="button"
                    onClick={() => {
                      setMaterialType(typeKey);
                      setUnit(cfg.defaultUnit);
                    }}
                    className={`rounded-xl py-2.5 px-2 border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      active
                        ? 'bg-[#38BDF8]/18 border-[#38BDF8] text-[#38BDF8]'
                        : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8] hover:border-[#36455E]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <BilingualLabel
                      ar={cfg.ar}
                      en={cfg.en}
                      size="xs"
                      align="center"
                      arClassName={active ? 'text-[#38BDF8]' : 'text-white'}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unit Quick-Select Pills for Selected Type + Custom Unit Input */}
          <div className="flex flex-col gap-2">
            <label htmlFor="inv-unit">
              <BilingualLabel ar="وحدة القياس" en="Measurement Unit" size="xs" />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {MATERIAL_TYPE_CONFIG[materialType].presets.map((preset) => {
                const selected = unit.toLowerCase() === preset.value.toLowerCase();
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setUnit(preset.value)}
                    className={`rounded-xl px-3 py-1.5 border text-[12px] font-bold transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#38BDF8]/18 border-[#38BDF8] text-[#38BDF8]'
                        : 'bg-[#0B0E14] border-[#263042] text-[#CBD5E1] hover:border-[#36455E]'
                    }`}
                  >
                    {preset.ar}{' '}
                    <span dir="ltr" className="opacity-70 text-[10px]">
                      / {preset.en}
                    </span>
                  </button>
                );
              })}
            </div>
            <input
              id="inv-unit"
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Liters / لتر"
              className="carz-input w-full rounded-xl px-3.5 py-2 text-[15px] font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="inv-qty">
                <BilingualLabel
                  ar={`الكمية (${getArabicUnitLabel(unit)}) *`}
                  en={`Quantity (${unit.trim() || 'unit'})`}
                  size="xs"
                />
              </label>
              <input
                id="inv-qty"
                type="number"
                required
                min={0}
                step="any"
                inputMode="decimal"
                dir="ltr"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="10"
                className="carz-input ltr-num w-full rounded-xl px-3.5 py-2.5 text-[16px] font-bold text-left"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="inv-price">
                <BilingualLabel ar="السعر الإجمالي (جنيه) *" en="Total Price (EGP)" size="xs" />
              </label>
              <input
                id="inv-price"
                type="number"
                required
                min={0}
                step="any"
                inputMode="decimal"
                dir="ltr"
                value={totalPriceInput}
                onChange={(e) => setTotalPriceInput(e.target.value)}
                placeholder="1500"
                className="carz-input ltr-num w-full rounded-xl px-3.5 py-2.5 text-[16px] font-bold text-left"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="inv-threshold">
                <BilingualLabel
                  ar={`تنبيه انخفاض عند (${getArabicUnitLabel(unit)})`}
                  en="Low-Stock Alert At"
                  size="xs"
                />
              </label>
              <input
                id="inv-threshold"
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                dir="ltr"
                value={minThreshold}
                onChange={(e) => setMinThreshold(e.target.value)}
                placeholder="2"
                className="carz-input ltr-num w-full rounded-xl px-3.5 py-2.5 text-[16px] font-bold text-left"
              />
            </div>
          </div>

          {/* Live Calculated Unit Price Preview */}
          {previewUnitPrice !== null && (
            <div className="rounded-xl bg-[#10221D] border border-[#10B981]/45 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <BilingualLabel
                ar={`سعر الـ ${getArabicUnitLabel(unit)} المحسوب تلقائياً`}
                en={`Calculated Price per ${unit.trim() || 'unit'}`}
                size="xs"
                arClassName="text-[#10B981]"
              />
              <span className="ltr-num text-[15px] font-black text-white">
                {previewUnitPrice.toLocaleString('en-US')} EGP / {getArabicUnitLabel(unit)}
              </span>
            </div>
          )}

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
            id="inv-submit-btn"
            type="submit"
            disabled={submitting}
            className="carz-btn-primary w-full rounded-xl py-3.5 px-4 flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-5 h-5 animate-spin text-white" />
            ) : (
              <Plus className="w-5 h-5 text-white" />
            )}
            <BilingualLabel
              ar="حفظ الصنف في المخزون"
              en="Save to Inventory"
              size="sm"
              align="center"
              enClassName="text-white/80"
            />
          </button>
        </form>
      )}

      {/* Saved Items List */}
      <section className="flex flex-col gap-3">
        {loading ? (
          <div className="carz-card rounded-2xl p-10 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
          </div>
        ) : items.length === 0 ? (
          <div className="carz-card rounded-2xl p-10 text-center flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-[#0B0E14] border border-[#263042] flex items-center justify-center">
              <Package className="w-7 h-7 text-[#38BDF8]" />
            </div>
            <BilingualLabel
              ar="مفيش خامات مسجلة في المخزون لسه"
              en="No inventory items tracked yet"
              size="md"
              align="center"
            />
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="carz-btn-primary rounded-xl px-5 py-2.5 mt-1 cursor-pointer"
            >
              <BilingualLabel
                ar="إضافة أول صنف"
                en="Add First Material"
                size="xs"
                align="center"
                enClassName="text-white/80"
              />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {items.map((item) => {
              const isLow = item.quantity <= item.minThreshold;
              const isBusy = busyId === item.id;
              const isEditingQty = editingQtyId === item.id;
              const isEditingTotal = editingTotalId === item.id;
              const isConfirmingDelete = confirmDeleteId === item.id;
              const itemTotalValue = Math.round(item.quantity * item.price * 100) / 100;

              return (
                <article
                  key={item.id}
                  className={`rounded-2xl p-4 border flex flex-col gap-3.5 transition-all ${
                    isLow
                      ? 'bg-[#1D1418] border-[#DC2626]/55 shadow-[0_8px_22px_-12px_rgba(220,38,38,0.45)]'
                      : 'carz-card'
                  }`}
                >
                  {/* Top Row: Name + Low Stock Badge + Delete */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-1 min-w-0">
                      <h3 className="text-[16px] font-extrabold text-white leading-snug truncate">
                        {item.name}
                      </h3>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-semibold text-[#94A3B8]">
                          الوحدة: <span className="text-white font-bold">{item.unit}</span>
                        </span>
                        <span className="text-[11px] text-[#94A3B8]/75 ltr-num">
                          • Min: {item.minThreshold}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isLow && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626]/20 border border-[#DC2626]/55 px-2.5 py-1 text-[10.5px] font-extrabold text-red-300">
                          <AlertTriangle className="w-3 h-3 text-[#DC2626]" />
                          مخزون منخفض
                        </span>
                      )}

                      {!isConfirmingDelete && (
                        <button
                          id={`inv-delete-${item.id}`}
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setConfirmDeleteId(item.id);
                            setEditingQtyId(null);
                            setEditingTotalId(null);
                          }}
                          aria-label={`Delete ${item.name}`}
                          className="w-8 h-8 rounded-lg bg-[#0B0E14] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Total Price (Inline Editable) -> Auto-Calculated Unit/Liter Price */}
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0B0E14]/90 border border-[#263042] p-2.5">
                    <div className="flex flex-col gap-1 min-w-0">
                      <span className="text-[10.5px] font-bold text-[#94A3B8]">
                        السعر الإجمالي • Total Price
                      </span>
                      {isEditingTotal ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            inputMode="decimal"
                            dir="ltr"
                            autoFocus
                            value={editingTotalValue}
                            onChange={(e) => setEditingTotalValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void saveInlineEditTotal(item);
                              } else if (e.key === 'Escape') {
                                setEditingTotalId(null);
                              }
                            }}
                            className="carz-input ltr-num w-full min-w-0 h-8 rounded-lg px-2 text-[14px] font-black"
                          />
                          <button
                            type="button"
                            onClick={() => void saveInlineEditTotal(item)}
                            aria-label="Save total price"
                            className="w-8 h-8 rounded-lg bg-[#10B981] text-[#0B0E14] flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <Check className="w-4 h-4 stroke-[3]" />
                          </button>
                        </div>
                      ) : (
                        <button
                          id={`inv-total-${item.id}`}
                          type="button"
                          disabled={item.quantity <= 0}
                          onClick={() => startInlineEditTotal(item)}
                          title="Tap to edit total price"
                          className="inline-flex items-center gap-1.5 text-start group cursor-pointer disabled:cursor-default"
                        >
                          <span className="ltr-num text-[15px] font-black text-[#10B981] group-hover:text-[#38BDF8] transition-colors truncate">
                            {itemTotalValue.toLocaleString('en-US')} EGP
                          </span>
                          {item.quantity > 0 && (
                            <Pencil className="w-3 h-3 text-[#94A3B8] group-hover:text-[#38BDF8] shrink-0" />
                          )}
                        </button>
                      )}
                    </div>

                    <div className="flex flex-col gap-1 items-end text-end border-r border-[#263042] pr-2.5">
                      <span className="text-[10.5px] font-bold text-[#94A3B8]">
                        سعر الوحدة • Per {item.unit}
                      </span>
                      <span className="ltr-num text-[14px] font-extrabold text-white">
                        {item.price.toLocaleString('en-US')} EGP / {item.unit}
                      </span>
                    </div>
                  </div>

                  {/* Delete Confirmation Strip */}
                  {isConfirmingDelete ? (
                    <div className="rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/45 p-3 flex items-center justify-between gap-2">
                      <BilingualLabel
                        ar="حذف الصنف نهائياً؟"
                        en="Delete item?"
                        size="xs"
                        arClassName="text-red-300"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(item.id)}
                          className="rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white px-3 py-1.5 text-[12px] font-bold cursor-pointer"
                        >
                          حذف
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg bg-[#0B0E14] border border-[#263042] text-[#CBD5E1] px-3 py-1.5 text-[12px] font-bold cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Quantity Controls: Large [-] [Tappable Quantity] [+] */
                    <div className="flex items-center gap-2.5">
                      <button
                        id={`inv-dec-${item.id}`}
                        type="button"
                        disabled={isBusy || item.quantity <= 0}
                        onClick={() => handleStep(item, -1)}
                        aria-label="Decrease quantity"
                        className="w-12 h-12 rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#DC2626]/60 active:scale-95 text-white flex items-center justify-center shrink-0 transition-all cursor-pointer disabled:opacity-40"
                      >
                        <Minus className="w-5 h-5" />
                      </button>

                      {/* Tappable Quantity Display / Inline Custom Input */}
                      {isEditingQty ? (
                        <div className="flex-1 flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            inputMode="decimal"
                            dir="ltr"
                            autoFocus
                            value={editingQtyValue}
                            onChange={(e) => setEditingQtyValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void saveInlineEditQty(item);
                              } else if (e.key === 'Escape') {
                                setEditingQtyId(null);
                              }
                            }}
                            className="carz-input ltr-num flex-1 min-w-0 h-12 rounded-xl px-3 text-center text-[20px] font-black"
                          />
                          <button
                            type="button"
                            onClick={() => void saveInlineEditQty(item)}
                            aria-label="Save quantity"
                            className="w-11 h-12 rounded-xl bg-[#10B981] text-[#0B0E14] flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <Check className="w-5 h-5 stroke-[3]" />
                          </button>
                        </div>
                      ) : (
                        <button
                          id={`inv-qty-${item.id}`}
                          type="button"
                          onClick={() => startInlineEditQty(item)}
                          title="Tap to edit quantity"
                          className={`flex-1 h-12 rounded-xl border flex flex-col items-center justify-center transition-colors cursor-pointer ${
                            isLow
                              ? 'bg-[#DC2626]/12 border-[#DC2626]/45 hover:border-[#DC2626]'
                              : 'bg-[#0B0E14] border-[#263042] hover:border-[#38BDF8]/60'
                          }`}
                        >
                          <span
                            className={`ltr-num text-[22px] font-black leading-none ${
                              isLow ? 'text-red-300' : 'text-[#38BDF8]'
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 className="w-5 h-5 animate-spin inline" />
                            ) : (
                              item.quantity
                            )}
                          </span>
                          <span
                            dir="ltr"
                            className="text-[9.5px] font-semibold text-[#94A3B8]/80 mt-0.5"
                          >
                            {item.unit} • tap to edit
                          </span>
                        </button>
                      )}

                      <button
                        id={`inv-inc-${item.id}`}
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStep(item, 1)}
                        aria-label="Increase quantity"
                        className="w-12 h-12 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/50 hover:bg-[#38BDF8]/25 active:scale-95 text-[#38BDF8] flex items-center justify-center shrink-0 transition-all cursor-pointer disabled:opacity-40"
                      >
                        <Plus className="w-5 h-5 stroke-[2.5]" />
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
