import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Coffee,
  Flame,
  Loader2,
  Pencil,
  Phone,
  Plus,
  Snowflake,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import {
  assignExistingUserAsCafeStaff,
  CAFE_CATEGORIES,
  CAFE_PROMO_PRESETS,
  createCafeMenuItem,
  createCafeStaffAccount,
  deleteCafeMenuItem,
  removeCafeStaffRole,
  toggleCafeMenuItemAvailability,
  updateCafeMenuItem,
  useCafeStaffUsers,
} from '../../hooks/useCafe';
import { formatPhoneDisplay } from '../../lib/phoneAuth';
import type { BilingualMessage, CafeCategory, CafeMenuItem } from '../../types';

interface CafeMenuTabProps {
  items: CafeMenuItem[];
  activeCount: number;
  loading: boolean;
}

const CATEGORY_META: Record<
  CafeCategory,
  { ar: string; en: string; icon: typeof Coffee; accentClass: string }
> = {
  hot_drinks: {
    ar: 'مشروبات ساخنة',
    en: 'Hot Drinks',
    icon: Flame,
    accentClass: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
  },
  cold_drinks: {
    ar: 'مشروبات باردة',
    en: 'Cold Drinks',
    icon: Snowflake,
    accentClass: 'bg-[#38BDF8]/15 border-[#38BDF8]/40 text-[#38BDF8]',
  },
  snacks: {
    ar: 'سناكس',
    en: 'Snacks',
    icon: UtensilsCrossed,
    accentClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
  },
};

export function CafeMenuTab({ items, activeCount, loading }: CafeMenuTabProps) {
  const { cafeStaff, loading: staffLoading } = useCafeStaffUsers(true);

  // Category filter
  const [filterCategory, setFilterCategory] = useState<'all' | CafeCategory>('all');

  // Add / Edit Menu Item form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CafeMenuItem | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState<CafeCategory>('hot_drinks');
  const [badgeText, setBadgeText] = useState('');
  const [available, setAvailable] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<BilingualMessage | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Cafe Staff account management state
  const [staffMode, setStaffMode] = useState<'none' | 'create' | 'assign'>('none');
  const [staffFullName, setStaffFullName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffPin, setStaffPin] = useState('');
  const [assignPhone, setAssignPhone] = useState('');
  const [staffBusy, setStaffBusy] = useState(false);
  const [staffFeedback, setStaffFeedback] = useState<{
    type: 'error' | 'success';
    msg: BilingualMessage;
  } | null>(null);

  const filteredItems = useMemo(() => {
    if (filterCategory === 'all') return items;
    return items.filter((item) => item.category === filterCategory);
  }, [items, filterCategory]);

  const openAddForm = () => {
    setEditingItem(null);
    setName('');
    setPrice('');
    setCategory('hot_drinks');
    setBadgeText('');
    setAvailable(true);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (item: CafeMenuItem) => {
    setEditingItem(item);
    setName(item.name);
    setPrice(String(item.price));
    setCategory(item.category);
    setBadgeText(item.badgeText);
    setAvailable(item.available);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmitItem = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const parsedPrice = Number(price);

    if (!cleanName) {
      setFormError({
        ar: 'اكتب اسم الصنف الأول',
        en: 'Please enter the item name',
      });
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || price.trim() === '') {
      setFormError({
        ar: 'اكتب سعر صحيح بالجنيه',
        en: 'Please enter a valid price in EGP',
      });
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const payload = {
        name: cleanName,
        price: Math.round(parsedPrice),
        category,
        badgeText: badgeText.trim(),
        available,
      };
      if (editingItem) {
        await updateCafeMenuItem(editingItem.id, payload);
      } else {
        await createCafeMenuItem(payload);
      }
      setFormOpen(false);
      setEditingItem(null);
    } catch (err) {
      console.error('[Carz Cafe] Save menu item error:', err);
      setFormError({
        ar: 'حصلت مشكلة أثناء الحفظ، جرب تاني',
        en: 'Could not save menu item — please try again',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAvailable = async (item: CafeMenuItem) => {
    setBusyId(item.id);
    try {
      await toggleCafeMenuItemAvailability(item.id, !item.available);
    } catch (err) {
      console.error('[Carz Cafe] Toggle availability error:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteItem = async (id: string) => {
    setBusyId(id);
    try {
      await deleteCafeMenuItem(id);
      setConfirmDeleteId(null);
    } catch (err) {
      console.error('[Carz Cafe] Delete item error:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateCafeStaff = async (e: FormEvent) => {
    e.preventDefault();
    setStaffFeedback(null);

    if (!staffFullName.trim()) {
      setStaffFeedback({
        type: 'error',
        msg: { ar: 'اكتب اسم موظف الكافيه', en: 'Enter staff member name' },
      });
      return;
    }
    if (staffPassword.length < 6) {
      setStaffFeedback({
        type: 'error',
        msg: {
          ar: 'كلمة المرور لازم تكون 6 حروف أو أرقام على الأقل',
          en: 'Password must be at least 6 characters',
        },
      });
      return;
    }
    if (!/^\d{4}$/.test(staffPin.trim())) {
      setStaffFeedback({
        type: 'error',
        msg: {
          ar: 'رمز الاسترداد لازم يكون 4 أرقام بالظبط',
          en: 'Recovery PIN must be exactly 4 digits',
        },
      });
      return;
    }

    setStaffBusy(true);
    try {
      await createCafeStaffAccount({
        fullName: staffFullName,
        phone: staffPhone,
        password: staffPassword,
        recoveryPin: staffPin,
      });
      setStaffFullName('');
      setStaffPhone('');
      setStaffPassword('');
      setStaffPin('');
      setStaffMode('none');
      setStaffFeedback({
        type: 'success',
        msg: {
          ar: 'تم إنشاء حساب موظف الكافيه بنجاح',
          en: 'Cafe staff account created successfully',
        },
      });
    } catch (err) {
      const code =
        typeof err === 'object' && err && 'code' in err
          ? String((err as { code?: unknown }).code)
          : err instanceof Error
            ? err.message
            : '';

      if (code === 'auth/email-already-in-use') {
        setStaffFeedback({
          type: 'error',
          msg: {
            ar: 'الرقم ده مسجل بالفعل — استخدم "ترقية حساب حالي"',
            en: 'This phone is already registered — use "Assign Existing User"',
          },
        });
      } else if (code === 'INVALID_PHONE') {
        setStaffFeedback({
          type: 'error',
          msg: { ar: 'اكتب رقم موبايل مصري صحيح', en: 'Enter a valid Egyptian phone number' },
        });
      } else {
        setStaffFeedback({
          type: 'error',
          msg: { ar: 'معرفناش نعمل الحساب دلوقتي، جرب تاني', en: 'Could not create account' },
        });
      }
    } finally {
      setStaffBusy(false);
    }
  };

  const handleAssignExistingStaff = async (e: FormEvent) => {
    e.preventDefault();
    setStaffFeedback(null);
    setStaffBusy(true);
    try {
      await assignExistingUserAsCafeStaff(assignPhone);
      setAssignPhone('');
      setStaffMode('none');
      setStaffFeedback({
        type: 'success',
        msg: {
          ar: 'تم تعيين الحساب كـ موظف كافيه بنجاح',
          en: 'User assigned to cafe_staff role',
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'USER_NOT_FOUND') {
        setStaffFeedback({
          type: 'error',
          msg: {
            ar: 'مفيش حساب مسجل بالرقم ده — اعمل حساب جديد',
            en: 'No user found with this phone — create a new account instead',
          },
        });
      } else {
        setStaffFeedback({
          type: 'error',
          msg: {
            ar: 'اكتب رقم موبايل مصري صحيح',
            en: 'Enter a valid Egyptian phone number',
          },
        });
      }
    } finally {
      setStaffBusy(false);
    }
  };

  const handleRemoveCafeStaff = async (phone: string) => {
    setStaffBusy(true);
    try {
      await removeCafeStaffRole(phone);
    } catch (err) {
      console.error('[Carz Cafe] Remove cafe_staff role error:', err);
    } finally {
      setStaffBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header + Summary Tile + Add Item CTA */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
            <Coffee className="w-5 h-5" />
          </div>
          <div>
            <BilingualLabel ar="منيو الكافيه" en="Cafe Menu" size="lg" />
            <p className="text-[12px] font-semibold text-[#94A3B8] mt-0.5">
              <span className="ltr-num font-extrabold text-amber-300">{activeCount}</span>{' '}
              صنف متاح من أصل{' '}
              <span className="ltr-num font-extrabold text-white">{items.length}</span>
            </p>
          </div>
        </div>

        <button
          id="cafe-add-item-btn"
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
            ar={formOpen ? 'إغلاق النموذج' : 'إضافة صنف جديد'}
            en={formOpen ? 'Close Form' : 'Add Cafe Item'}
            size="sm"
            enClassName="text-white/80"
          />
        </button>
      </div>

      {/* Add / Edit Cafe Menu Item Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmitItem}
          className="carz-card rounded-2xl p-4 sm:p-5 border-amber-500/45 flex flex-col gap-4"
        >
          <BilingualLabel
            ar={editingItem ? 'تعديل صنف في المنيو' : 'إضافة صنف جديد لمنيو الكافيه'}
            en={editingItem ? 'Edit Cafe Menu Item' : 'Add New Cafe Item'}
            size="md"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="cafe-item-name">
                <BilingualLabel ar="اسم الصنف *" en="Item Name" size="xs" />
              </label>
              <input
                id="cafe-item-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: قهوة تركي، أيس لاتيه..."
                className="carz-input rounded-xl px-3.5 py-3 text-[16px] font-semibold"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cafe-item-price">
                <BilingualLabel ar="السعر (جنيه) *" en="Price (EGP)" size="xs" />
              </label>
              <input
                id="cafe-item-price"
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                dir="ltr"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="45"
                className="carz-input ltr-num rounded-xl px-3.5 py-3 text-[16px] font-bold"
                required
              />
            </div>
          </div>

          {/* Category Selector */}
          <div className="flex flex-col gap-1.5">
            <BilingualLabel ar="القسم" en="Category" size="xs" />
            <div className="grid grid-cols-3 gap-2">
              {CAFE_CATEGORIES.map((cat) => {
                const selected = category === cat.id;
                const Icon = CATEGORY_META[cat.id].icon;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`rounded-xl py-2.5 px-2 border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      selected
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8] hover:border-[#36455E]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <BilingualLabel
                      ar={cat.ar}
                      en={cat.en}
                      size="xs"
                      align="center"
                      arClassName={selected ? 'text-amber-200' : 'text-white'}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Promo Badge + Presets */}
          <div className="flex flex-col gap-2">
            <label htmlFor="cafe-item-badge">
              <BilingualLabel
                ar="علامة مميزة (اختياري)"
                en="Promo Badge (Optional)"
                size="xs"
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CAFE_PROMO_PRESETS.map((preset) => {
                const active = badgeText === preset.value;
                return (
                  <button
                    key={preset.en}
                    type="button"
                    onClick={() => setBadgeText(preset.value)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {preset.ar} • {preset.en}
                  </button>
                );
              })}
            </div>
            <input
              id="cafe-item-badge"
              type="text"
              value={badgeText}
              onChange={(e) => setBadgeText(e.target.value)}
              placeholder="مثال: الأكثر طلباً / Best Seller"
              className="carz-input rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
            />
          </div>

          {/* Available Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0E14] border border-[#263042] px-3.5 py-3">
            <BilingualLabel
              ar="متاح للطلب"
              en="Available for Ordering"
              size="sm"
            />
            <button
              type="button"
              role="switch"
              aria-checked={available}
              onClick={() => setAvailable((prev) => !prev)}
              className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
                available ? 'bg-[#10B981]' : 'bg-[#263042]'
              }`}
            >
              <span
                className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-all ${
                  available ? 'left-1' : 'left-6'
                }`}
              />
            </button>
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

          <div className="grid grid-cols-2 gap-2.5">
            <button
              id="cafe-save-item-btn"
              type="submit"
              disabled={submitting}
              className="carz-btn-primary rounded-xl py-3 px-4 flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Check className="w-4 h-4 text-white" />
              )}
              <BilingualLabel
                ar={editingItem ? 'حفظ التعديل' : 'إضافة للمنيو'}
                en={editingItem ? 'Save Changes' : 'Add to Menu'}
                size="xs"
                align="center"
                enClassName="text-white/80"
              />
            </button>

            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingItem(null);
              }}
              className="rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#94A3B8]/50 py-3 px-4 flex items-center justify-center cursor-pointer"
            >
              <BilingualLabel ar="إلغاء" en="Cancel" size="xs" align="center" />
            </button>
          </div>
        </form>
      )}

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar slot-scroll-strip pb-1">
        <button
          type="button"
          onClick={() => setFilterCategory('all')}
          className={`shrink-0 rounded-xl px-3.5 py-2 border text-[12.5px] font-bold transition-colors cursor-pointer ${
            filterCategory === 'all'
              ? 'bg-[#DC2626] border-[#DC2626] text-white'
              : 'bg-[#141923] border-[#263042] text-[#94A3B8] hover:text-white'
          }`}
        >
          الكل ({items.length})
        </button>

        {CAFE_CATEGORIES.map((cat) => {
          const count = items.filter((i) => i.category === cat.id).length;
          const active = filterCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilterCategory(cat.id)}
              className={`shrink-0 rounded-xl px-3.5 py-2 border text-[12.5px] font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-[#141923] border-[#263042] text-[#94A3B8] hover:text-white'
              }`}
            >
              {cat.ar} ({count})
            </button>
          );
        })}
      </div>

      {/* Menu Items List */}
      {loading ? (
        <div className="carz-card rounded-2xl p-10 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="carz-card rounded-2xl p-8 text-center flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
            <Coffee className="w-7 h-7 text-amber-400" />
          </div>
          <BilingualLabel
            ar="منيو الكافيه فاضي حالياً"
            en="Cafe Menu is Empty"
            size="md"
            align="center"
          />
          <p className="text-[12.5px] text-[#94A3B8] max-w-[280px]">
            ابدأ بإضافة المشروبات والسناكس وهتظهر تلقائياً للعملاء والكاشير
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredItems.map((item) => {
            const catMeta = CATEGORY_META[item.category];
            const CatIcon = catMeta.icon;
            const isBusy = busyId === item.id;
            const isConfirmDelete = confirmDeleteId === item.id;

            return (
              <article
                key={item.id}
                className={`rounded-2xl p-4 border flex flex-col gap-3 transition-all ${
                  item.available
                    ? 'carz-card'
                    : 'bg-[#10141C] border-[#263042]/70 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[16px] font-extrabold text-white leading-tight truncate">
                        {item.name}
                      </h3>
                      {item.badgeText && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/45 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                          <Sparkles className="w-3 h-3" />
                          {item.badgeText}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${catMeta.accentClass}`}
                      >
                        <CatIcon className="w-3 h-3" />
                        {catMeta.ar}
                      </span>
                    </div>
                  </div>

                  <span className="ltr-num text-[18px] font-black text-amber-300 shrink-0">
                    {item.price}{' '}
                    <span className="text-[11px] font-bold text-[#94A3B8]">EGP</span>
                  </span>
                </div>

                {/* Action Row: 1-tap Available toggle, Edit, Delete */}
                {isConfirmDelete ? (
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#263042]">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDeleteItem(item.id)}
                      className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white py-2 px-3 text-[12px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      تأكيد الحذف
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-xl bg-[#0B0E14] border border-[#263042] text-[#CBD5E1] py-2 px-3 text-[12px] font-bold cursor-pointer"
                    >
                      تراجع
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#263042]/80">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleAvailable(item)}
                      className={`flex-1 rounded-xl py-2 px-3 border text-[12px] font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        item.available
                          ? 'bg-[#10B981]/15 border-[#10B981]/45 text-[#10B981] hover:bg-[#10B981]/25'
                          : 'bg-[#0B0E14] border-[#263042] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <span
                          className={`w-2 h-2 rounded-full ${
                            item.available ? 'bg-[#10B981]' : 'bg-[#64748B]'
                          }`}
                        />
                      )}
                      {item.available ? 'متاح • Available' : 'غير متاح • Unavailable'}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      aria-label={`Edit ${item.name}`}
                      className="w-9 h-9 rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#38BDF8]/60 text-[#94A3B8] hover:text-[#38BDF8] flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      aria-label={`Delete ${item.name}`}
                      className="w-9 h-9 rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 flex items-center justify-center cursor-pointer"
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

      {/* Cafe Staff Accounts Management (Create or Assign cafe_staff role) */}
      <section className="carz-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4 mt-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/35 text-[#38BDF8] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <BilingualLabel
              ar="حسابات موظفي الكافيه"
              en="Cafe Staff Accounts (cafe_staff)"
              size="md"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              id="cafe-staff-create-toggle"
              type="button"
              onClick={() => {
                setStaffFeedback(null);
                setStaffMode((m) => (m === 'create' ? 'none' : 'create'));
              }}
              className={`flex-1 sm:flex-initial rounded-xl py-2 px-3 border text-[12px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                staffMode === 'create'
                  ? 'bg-[#DC2626] border-[#DC2626] text-white'
                  : 'bg-[#0B0E14] border-[#263042] text-white hover:border-[#38BDF8]/50'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              حساب جديد
            </button>

            <button
              id="cafe-staff-assign-toggle"
              type="button"
              onClick={() => {
                setStaffFeedback(null);
                setStaffMode((m) => (m === 'assign' ? 'none' : 'assign'));
              }}
              className={`flex-1 sm:flex-initial rounded-xl py-2 px-3 border text-[12px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                staffMode === 'assign'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-[#0B0E14] border-[#263042] text-white hover:border-amber-400/50'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              ترقية حساب حالي
            </button>
          </div>
        </div>

        {staffFeedback && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 ${
              staffFeedback.type === 'success'
                ? 'bg-[#10B981]/12 border-[#10B981]/45'
                : 'bg-[#DC2626]/12 border-[#DC2626]/45'
            }`}
          >
            <BilingualLabel
              ar={staffFeedback.msg.ar}
              en={staffFeedback.msg.en}
              size="xs"
              arClassName={
                staffFeedback.type === 'success' ? 'text-[#10B981]' : 'text-red-300'
              }
            />
          </div>
        )}

        {staffMode === 'create' && (
          <form
            onSubmit={handleCreateCafeStaff}
            className="rounded-xl bg-[#0B0E14] border border-[#263042] p-3.5 flex flex-col gap-3"
          >
            <BilingualLabel
              ar="إنشاء حساب موظف كافيه جديد"
              en="Create New cafe_staff Login"
              size="sm"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={staffFullName}
                onChange={(e) => setStaffFullName(e.target.value)}
                placeholder="اسم الموظف / Staff Name"
                className="carz-input rounded-xl px-3 py-2.5 text-[16px] font-semibold"
                required
              />
              <input
                type="tel"
                inputMode="tel"
                dir="ltr"
                value={staffPhone}
                onChange={(e) => setStaffPhone(e.target.value)}
                placeholder="010XXXXXXXX"
                className="carz-input ltr-num rounded-xl px-3 py-2.5 text-[16px] font-semibold"
                required
              />
              <input
                type="password"
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                placeholder="كلمة المرور (6+ أحرف) / Password"
                className="carz-input rounded-xl px-3 py-2.5 text-[16px] font-semibold"
                required
              />
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                dir="ltr"
                value={staffPin}
                onChange={(e) => setStaffPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="رمز استرداد (4 أرقام) / 4-Digit PIN"
                className="carz-input ltr-num rounded-xl px-3 py-2.5 text-[16px] font-bold"
                required
              />
            </div>

            <button
              type="submit"
              disabled={staffBusy}
              className="carz-btn-primary rounded-xl py-2.5 px-4 flex items-center justify-center gap-2 cursor-pointer"
            >
              {staffBusy ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <UserPlus className="w-4 h-4 text-white" />
              )}
              <BilingualLabel
                ar="إنشاء حساب الكافيه"
                en="Create Cafe Staff Account"
                size="xs"
                enClassName="text-white/80"
              />
            </button>
          </form>
        )}

        {staffMode === 'assign' && (
          <form
            onSubmit={handleAssignExistingStaff}
            className="rounded-xl bg-[#0B0E14] border border-[#263042] p-3.5 flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="tel"
              inputMode="tel"
              dir="ltr"
              value={assignPhone}
              onChange={(e) => setAssignPhone(e.target.value)}
              placeholder="رقم موبايل الحساب المسجل (010...)"
              className="carz-input ltr-num flex-1 rounded-xl px-3 py-2.5 text-[16px] font-semibold"
              required
            />
            <button
              type="submit"
              disabled={staffBusy}
              className="rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B0E14] font-extrabold text-[13px] py-2.5 px-4 flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              {staffBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UserCheck className="w-4 h-4" />
              )}
              تعيين كموظف كافيه
            </button>
          </form>
        )}

        {staffLoading ? (
          <div className="py-4 flex justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#38BDF8]" />
          </div>
        ) : cafeStaff.length === 0 ? (
          <p className="text-[12.5px] text-[#94A3B8]">
            لا يوجد حسابات موظفي كافيه بعد — أضف حساب جديد أو قم بترقية رقم مسجل.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {cafeStaff.map((member) => (
              <div
                key={member.phone || member.uid}
                className="rounded-xl bg-[#0B0E14] border border-[#263042] px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-extrabold text-white truncate">
                      {member.full_name}
                    </span>
                    <span className="rounded-md bg-amber-500/15 border border-amber-500/35 px-2 py-0.5 text-[10px] font-extrabold text-amber-300 ltr-num">
                      cafe_staff
                    </span>
                  </div>
                  <span className="ltr-num text-[12px] text-[#94A3B8] inline-flex items-center gap-1 mt-0.5">
                    <Phone className="w-3 h-3" />
                    {formatPhoneDisplay(member.phone)}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={staffBusy}
                  onClick={() => void handleRemoveCafeStaff(member.phone)}
                  className="rounded-lg bg-[#141923] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 px-2.5 py-1.5 text-[11px] font-bold cursor-pointer shrink-0"
                >
                  إزالة الصلاحية
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
