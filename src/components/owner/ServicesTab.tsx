import { useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Clock, Eye, EyeOff, Loader2, Pencil, Plus, X } from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import {
  createWashService,
  toggleWashServiceActive,
  updateWashService,
} from '../../hooks/useServices';
import type { ServiceCategory, WashService } from '../../types';

interface ServicesTabProps {
  mainServices: WashService[];
  addonServices: WashService[];
  loading: boolean;
}

export function ServicesTab({ mainServices, addonServices, loading }: ServicesTabProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<WashService | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Form state
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [priceEgp, setPriceEgp] = useState('');
  const [durationMins, setDurationMins] = useState('');
  const [category, setCategory] = useState<ServiceCategory>('main');
  const [saving, setSaving] = useState(false);

  const openAddModal = () => {
    setEditingService(null);
    setNameAr('');
    setNameEn('');
    setPriceEgp('');
    setDurationMins('20');
    setCategory('main');
    setModalOpen(true);
  };

  const openEditModal = (svc: WashService) => {
    setEditingService(svc);
    setNameAr(svc.name_ar);
    setNameEn(svc.name_en);
    setPriceEgp(String(svc.price_egp));
    setDurationMins(String(svc.duration_mins));
    setCategory(svc.category);
    setModalOpen(true);
  };

  const handleToggleActive = async (svc: WashService) => {
    setBusyId(svc.id);
    try {
      await toggleWashServiceActive(svc.id, !svc.active);
    } catch (err) {
      console.error('[Carz Owner] Failed toggling service active:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim() || !nameEn.trim() || !priceEgp) return;

    setSaving(true);
    try {
      const payload = {
        name_ar: nameAr.trim(),
        name_en: nameEn.trim(),
        category,
        price_egp: Math.max(0, Number(priceEgp)),
        duration_mins: Math.max(5, Number(durationMins) || 15),
      };

      if (editingService) {
        await updateWashService(editingService.id, payload);
      } else {
        await createWashService(payload);
      }
      setModalOpen(false);
    } catch (err) {
      console.error('[Carz Owner] Failed saving service:', err);
    } finally {
      setSaving(false);
    }
  };

  const renderServiceCard = (svc: WashService) => {
    const isBusy = busyId === svc.id;
    const isHidden = svc.active === false;

    return (
      <div
        key={svc.id}
        className={`rounded-2xl p-4 border flex items-center justify-between gap-3 transition-all ${
          isHidden
            ? 'bg-[#0E121B] border-[#1E2738] opacity-65'
            : 'carz-card'
        }`}
      >
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <BilingualLabel ar={svc.name_ar} en={svc.name_en} size="sm" />
            {isHidden && (
              <span className="rounded-md bg-[#263042] px-2 py-0.5 text-[10px] font-bold text-[#94A3B8]">
                مخفي • Hidden
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-0.5">
            <span className="ltr-num text-[15px] font-black text-[#38BDF8]">
              {svc.price_egp} EGP
            </span>
            <span className="ltr-num inline-flex items-center gap-1 text-[11px] text-[#94A3B8]">
              <Clock className="w-3 h-3" />
              {svc.duration_mins} min
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            id={`service-edit-${svc.id}`}
            type="button"
            onClick={() => openEditModal(svc)}
            className="rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#38BDF8]/60 px-3 py-2 flex items-center gap-1.5 text-[12px] font-bold text-white cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>تعديل</span>
          </button>

          <button
            id={`service-toggle-${svc.id}`}
            type="button"
            disabled={isBusy}
            onClick={() => handleToggleActive(svc)}
            title={isHidden ? 'Show Service' : 'Hide Service'}
            className={`rounded-xl border px-2.5 py-2 flex items-center gap-1 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
              isHidden
                ? 'bg-[#0B0E14] border-[#263042] text-[#94A3B8] hover:text-white'
                : 'bg-[#10B981]/12 border-[#10B981]/40 text-[#10B981]'
            }`}
          >
            {isBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isHidden ? (
              <EyeOff className="w-3.5 h-3.5" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
            <span>{isHidden ? 'مخفي' : 'مفعل'}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <BilingualLabel ar="الخدمات والأسعار" en="Services & Pricing Manager" size="lg" />

          <button
            id="owner-add-service-btn"
            type="button"
            onClick={openAddModal}
            className="carz-btn-primary w-full sm:w-auto rounded-2xl py-3 px-4 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-5 h-5 text-white shrink-0 stroke-[2.5]" />
            <BilingualLabel
              ar="إضافة خدمة جديدة"
              en="Add Service"
              size="sm"
              enClassName="text-white/80"
            />
          </button>
        </div>

        {loading ? (
          <div className="carz-card rounded-2xl p-10 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
          </div>
        ) : (
          <>
            <section className="flex flex-col gap-2.5">
              <BilingualLabel ar="الغسلات الأساسية" en="Main Services" size="md" />
              {mainServices.map(renderServiceCard)}
            </section>

            <section className="flex flex-col gap-2.5">
              <BilingualLabel ar="الإضافات" en="Add-ons" size="md" />
              {addonServices.map(renderServiceCard)}
            </section>
          </>
        )}
      </div>

      {/* Add / Edit Service Modal (portaled to body with pinned Save footer + scrollable fields) */}
      {modalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Service Editor"
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center pt-[env(safe-area-inset-top)] sm:p-4"
          >
            <div className="bg-[#141923] border border-[#263042] rounded-t-3xl sm:rounded-2xl w-full max-w-md max-h-[85dvh] flex flex-col overflow-hidden shadow-2xl">
              {/* Pinned Header */}
              <div className="shrink-0 px-5 pt-4 pb-3 border-b border-[#263042]/70 flex items-center justify-between gap-2">
                <BilingualLabel
                  ar={editingService ? 'تعديل الخدمة' : 'إضافة خدمة جديدة'}
                  en={editingService ? 'Edit Service' : 'Add New Service'}
                  size="md"
                />
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close"
                  className="w-9 h-9 rounded-xl bg-[#0B0E14] border border-[#263042] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
                {/* Scrollable Fields Body */}
                <div className="flex-1 min-h-0 app-scroll px-5 py-4 flex flex-col gap-3.5">
                  <div className="flex flex-col gap-1.5">
                    <BilingualLabel ar="الاسم بالعربي" en="Arabic Name" size="xs" />
                    <input
                      type="text"
                      required
                      value={nameAr}
                      onChange={(e) => setNameAr(e.target.value)}
                      placeholder="مثال: غسيل كيماوي"
                      className="carz-input w-full rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <BilingualLabel ar="الاسم بالإنجليزي" en="English Name" size="xs" />
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={nameEn}
                      onChange={(e) => setNameEn(e.target.value)}
                      placeholder="e.g. Deep Interior Detailing"
                      className="carz-input w-full rounded-xl px-3.5 py-2.5 text-[16px] font-semibold text-left"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <BilingualLabel ar="السعر (EGP)" en="Price (EGP)" size="xs" />
                      <input
                        type="number"
                        required
                        min={0}
                        inputMode="numeric"
                        dir="ltr"
                        value={priceEgp}
                        onChange={(e) => setPriceEgp(e.target.value)}
                        placeholder="200"
                        className="carz-input ltr-num w-full rounded-xl px-3.5 py-2.5 text-[16px] font-bold text-left"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <BilingualLabel ar="المدة (دقيقة)" en="Duration (mins)" size="xs" />
                      <input
                        type="number"
                        required
                        min={5}
                        inputMode="numeric"
                        dir="ltr"
                        value={durationMins}
                        onChange={(e) => setDurationMins(e.target.value)}
                        placeholder="30"
                        className="carz-input ltr-num w-full rounded-xl px-3.5 py-2.5 text-[16px] font-bold text-left"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <BilingualLabel ar="التصنيف" en="Category" size="xs" />
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'main', ar: 'غسلة أساسية', en: 'Main Service' },
                          { id: 'addon', ar: 'إضافة', en: 'Add-on' },
                        ] as const
                      ).map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setCategory(cat.id)}
                          className={`rounded-xl py-2.5 px-3 border flex items-center justify-center cursor-pointer ${
                            category === cat.id
                              ? 'bg-[#192130] border-[#38BDF8]'
                              : 'bg-[#0B0E14] border-[#263042]'
                          }`}
                        >
                          <BilingualLabel ar={cat.ar} en={cat.en} size="xs" align="center" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Pinned Footer Submit CTA — Always Visible Above Home Indicator */}
                <div className="shrink-0 px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4 border-t border-[#263042]/70 bg-[#141923]">
                  <button
                    id="service-save-submit-btn"
                    type="submit"
                    disabled={saving}
                    className="carz-btn-primary w-full rounded-xl py-3.5 px-4 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {saving && <Loader2 className="w-5 h-5 animate-spin text-white" />}
                    <BilingualLabel
                      ar={editingService ? 'حفظ التعديلات' : 'إضافة الخدمة'}
                      en={editingService ? 'Save Changes' : 'Create Service'}
                      size="sm"
                      align="center"
                      enClassName="text-white/80"
                    />
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
