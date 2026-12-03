import { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import {
  Car,
  Check,
  Droplets,
  Gift,
  History,
  Loader2,
  Pencil,
  Sparkles,
  X,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import { db } from '../../lib/firebase';
import { sanitizePhone } from '../../lib/phoneAuth';
import { CARZ_STORE } from '../../lib/storeInfo';
import type { Booking, UserProfile } from '../../types';

interface LoyaltyTabProps {
  profile: UserProfile | null;
  completedBookings: Booking[];
  bookingsLoading: boolean;
  onUseFreeWashNow: () => void;
}

function formatWashDate(booking: Booking): string {
  if (!booking.created_at || typeof booking.created_at.toDate !== 'function') {
    return 'Recent';
  }
  const date = booking.created_at.toDate();
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function LoyaltyTab({
  profile,
  completedBookings,
  bookingsLoading,
  onUseFreeWashNow,
}: LoyaltyTabProps) {
  const [editingCar, setEditingCar] = useState(false);
  const [carDraft, setCarDraft] = useState('');
  const [savingCar, setSavingCar] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const stamps = Math.min(CARZ_STORE.stampsForFreeWash, Math.max(0, profile?.stamps ?? 0));
  const remaining = Math.max(0, CARZ_STORE.stampsForFreeWash - stamps);
  const freeWashes = profile?.free_washes ?? 0;

  const startEditingCar = () => {
    setCarDraft(profile?.car_info ?? '');
    setSavedFeedback(false);
    setEditingCar(true);
  };

  const handleSaveCar = async () => {
    const userDocId = sanitizePhone(profile?.phone ?? '');
    if (!userDocId) return;
    const trimmed = carDraft.trim();
    if (!trimmed) return;

    setSavingCar(true);
    try {
      await updateDoc(doc(db, 'users', userDocId), {
        car_info: trimmed,
      });
      setEditingCar(false);
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2400);
    } catch (err) {
      console.error('[Carz] Failed updating car_info:', err);
    } finally {
      setSavingCar(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="sr-only">كارت الولاء — Loyalty & Car</h1>
        <BilingualLabel ar="كارت الولاء" en="Loyalty & Car" size="lg" />
      </div>

      {/* Compact "Your Car" Card with 1-tap inline edit & save */}
      <section className="carz-card rounded-2xl p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0B0E14] border border-[#263042] flex items-center justify-center shrink-0">
              <Car className="w-4 h-4 text-[#38BDF8]" />
            </div>
            <BilingualLabel ar="بيانات عربيتك" en="Your Car" size="sm" />
          </div>

          {!editingCar && (
            <button
              id="edit-car-info-btn"
              type="button"
              onClick={startEditingCar}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#38BDF8]/60 px-3 py-1.5 transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span className="text-[12px] font-bold text-white">تعديل</span>
              <span dir="ltr" className="text-[10px] text-[#94A3B8]/70">
                Edit
              </span>
            </button>
          )}
        </div>

        {editingCar ? (
          <div className="flex flex-col gap-2.5">
            <input
              id="car-info-inline-input"
              type="text"
              value={carDraft}
              onChange={(e) => setCarDraft(e.target.value)}
              placeholder="مثال: كيا سيراتو أبيض"
              autoFocus
              className="carz-input w-full rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
            />
            <div className="flex items-center gap-2">
              <button
                id="save-car-info-btn"
                type="button"
                disabled={savingCar || !carDraft.trim()}
                onClick={handleSaveCar}
                className="flex-1 carz-btn-primary rounded-xl py-2.5 px-4 flex items-center justify-center gap-2 cursor-pointer"
              >
                {savingCar ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <Check className="w-4 h-4 text-white" />
                )}
                <BilingualLabel
                  ar="حفظ التعديل"
                  en="Save"
                  size="xs"
                  align="center"
                  enClassName="text-white/80"
                />
              </button>
              <button
                type="button"
                disabled={savingCar}
                onClick={() => setEditingCar(false)}
                className="rounded-xl bg-[#0B0E14] border border-[#263042] hover:border-[#94A3B8]/50 px-3.5 py-2.5 text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-[#0B0E14] border border-[#263042] px-3.5 py-3 flex items-center justify-between gap-2">
            <span className="text-[15px] font-bold text-white">
              {profile?.car_info || 'لم يتم إضافة العربية'}
            </span>
            {savedFeedback && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#10B981]">
                <Check className="w-3.5 h-3.5" />
                اتحفظت
              </span>
            )}
          </div>
        )}
      </section>

      {/* Sleek Metallic Dark Loyalty Card */}
      <section className="carz-loyalty-card rounded-2xl p-5 flex flex-col gap-5 relative overflow-hidden">
        {/* Card Header */}
        <div className="flex items-start justify-between gap-3">
          <BilingualLabel
            ar="اغسل 5 مرات.. والسادسة علينا!"
            en="Wash 5 times, 6th is FREE"
            size="md"
          />
          <span className="ltr-num shrink-0 rounded-full bg-[#38BDF8]/15 border border-[#38BDF8]/40 px-3 py-1 text-[12px] font-extrabold text-[#38BDF8]">
            {stamps} / {CARZ_STORE.stampsForFreeWash}
          </span>
        </div>

        {/* 5 Circular Car-Wash Stamp Slots filled with Electric Cyan (#38BDF8) */}
        <div className="grid grid-cols-5 gap-2.5 py-1">
          {Array.from({ length: CARZ_STORE.stampsForFreeWash }).map((_, idx) => {
            const filled = idx < stamps;
            return (
              <div
                key={idx}
                className={`aspect-square rounded-full border-2 flex flex-col items-center justify-center transition-all ${
                  filled
                    ? 'bg-[#38BDF8] border-[#7DD3FC] text-[#0B0E14] shadow-[0_0_20px_-4px_rgba(56,189,248,0.85)]'
                    : 'bg-[#0B0E14]/90 border-dashed border-[#2F3E57] text-[#94A3B8]/45'
                }`}
              >
                {filled ? (
                  <Droplets className="w-5 h-5 fill-current stroke-[2.2]" />
                ) : (
                  <span className="ltr-num text-[14px] font-extrabold">{idx + 1}</span>
                )}
              </div>
            );
          })}
        </div>

        {/* Dynamic Remaining Counter */}
        <div className="rounded-xl bg-[#0B0E14]/80 border border-[#263042] px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-[14px] font-bold text-white leading-snug">
              فاضلك <span className="ltr-num text-[#38BDF8] font-black">{remaining}</span>{' '}
              غسلات على الغسلة المجانية
            </span>
            <span dir="ltr" className="text-[11px] font-medium text-[#94A3B8]/75">
              {remaining} {remaining === 1 ? 'wash' : 'washes'} left
            </span>
          </div>
          <Sparkles className="w-5 h-5 text-[#38BDF8] shrink-0" />
        </div>

        {/* Glowing Free Wash Ready Badge (when free_washes > 0) */}
        {freeWashes > 0 && (
          <button
            id="free-wash-ready-badge"
            type="button"
            onClick={onUseFreeWashNow}
            className="w-full rounded-xl bg-[#38BDF8]/18 border border-[#38BDF8] px-4 py-3 flex items-center justify-between gap-3 shadow-[0_0_26px_-6px_rgba(56,189,248,0.75)] hover:bg-[#38BDF8]/25 transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#38BDF8] text-[#0B0E14] flex items-center justify-center shrink-0">
                <Gift className="w-5 h-5" />
              </div>
              <BilingualLabel
                ar="ليك غسلة مجانية جاهزة!"
                en={`Free Wash Ready • ${freeWashes} available`}
                size="sm"
                arClassName="text-[#38BDF8]"
                enClassName="text-white/80"
              />
            </div>

            <span className="ltr-num rounded-lg bg-[#38BDF8] text-[#0B0E14] px-2.5 py-1 text-[12px] font-black shrink-0">
              ×{freeWashes}
            </span>
          </button>
        )}
      </section>

      {/* Past Washes (Completed Bookings) */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <BilingualLabel ar="غسلاتك اللي فاتت" en="Past Washes" size="md" />
          <span className="ltr-num text-[11px] font-semibold text-[#94A3B8]/75">
            {completedBookings.length} Completed
          </span>
        </div>

        {bookingsLoading ? (
          <div className="carz-card rounded-2xl p-6 flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#38BDF8]" />
          </div>
        ) : completedBookings.length === 0 ? (
          <div className="carz-card rounded-2xl p-6 text-center flex flex-col items-center gap-2">
            <History className="w-6 h-6 text-[#94A3B8]/50" />
            <BilingualLabel
              ar="لسه مفيش غسلات مكتملة"
              en="No completed washes yet"
              size="sm"
              align="center"
              arClassName="text-[#94A3B8]"
            />
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {completedBookings.map((wash) => (
              <div
                key={wash.id}
                className="carz-card rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="ltr-num text-[12px] font-extrabold text-[#38BDF8]">
                      {wash.ticket_code}
                    </span>
                    <span className="ltr-num text-[11px] text-[#94A3B8]/70">
                      • {formatWashDate(wash)}
                    </span>
                  </div>
                  <BilingualLabel
                    ar={wash.service_name_ar}
                    en={wash.service_name_en}
                    size="sm"
                  />
                </div>

                <div className="flex flex-col items-end shrink-0">
                  <span className="ltr-num text-[15px] font-extrabold text-white">
                    {wash.total_price} EGP
                  </span>
                  {wash.used_free_wash ? (
                    <span className="text-[10px] font-bold text-[#38BDF8]">Free Wash</span>
                  ) : (
                    <span className="text-[10px] font-semibold text-[#10B981]">+1 Stamp</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
