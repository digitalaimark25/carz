import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import { useDateSlotCounts } from '../../hooks/useBookings';
import {
  blockSlotHour,
  saveSlotConfigBays,
  saveSlotConfigHours,
  setFullDayBlocked,
  unblockSlotHour,
  useBlockedDay,
} from '../../hooks/useSlotConfig';
import {
  formatHourNumberLabel,
  getLocalDateKey,
  getSlotBlockReason,
  isSlotBlocked,
  type TimeSlotOption,
} from '../../lib/storeInfo';
import type { BilingualMessage, SlotConfig } from '../../types';

interface SlotsTabProps {
  config: SlotConfig;
  activeBaysCount: number;
  hourlySlots: TimeSlotOption[];
  loading: boolean;
}

const OPEN_HOUR_OPTIONS: number[] = Array.from({ length: 25 }, (_, i) => 6 + i * 0.5); // 6:00 AM -> 6:00 PM
const CLOSE_HOUR_OPTIONS: number[] = Array.from({ length: 19 }, (_, i) => 18 + i * 0.5); // 6:00 PM -> 3:00 AM (+1)

function getDateKeyOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return getLocalDateKey(d);
}

export function SlotsTab({
  config,
  activeBaysCount,
  hourlySlots,
  loading,
}: SlotsTabProps) {
  const [todayKey] = useState(() => getDateKeyOffset(0));
  const [tomorrowKey] = useState(() => getDateKeyOffset(1));
  const [selectedDate, setSelectedDate] = useState(() => getDateKeyOffset(0));

  // Bay management state
  const [newBayName, setNewBayName] = useState('');
  const [savingBays, setSavingBays] = useState(false);
  const [confirmDeleteBayId, setConfirmDeleteBayId] = useState<string | null>(null);
  const [bayFeedback, setBayFeedback] = useState<{
    type: 'success' | 'error';
    msg: BilingualMessage;
  } | null>(null);

  // Operating hours draft state (tracks null until owner edits a dropdown)
  const [openHourDraft, setOpenHourDraft] = useState<number | null>(null);
  const [closeHourDraft, setCloseHourDraft] = useState<number | null>(null);
  const [savingHours, setSavingHours] = useState(false);
  const [hoursFeedback, setHoursFeedback] = useState<{
    type: 'success' | 'error';
    msg: BilingualMessage;
  } | null>(null);

  const openHourValue = openHourDraft ?? config.openHour;
  const closeHourValue = closeHourDraft ?? config.closeHour;
  const hoursDirty =
    openHourValue !== config.openHour || closeHourValue !== config.closeHour;

  // Blocked day / hours live listeners
  const { blockedDay, loading: blockedLoading } = useBlockedDay(selectedDate, true);
  const { counts: dateSlotCounts } = useDateSlotCounts(selectedDate, true);

  const [blockReason, setBlockReason] = useState('');
  const [busySlotKey, setBusySlotKey] = useState<string | null>(null);
  const [busyFullDay, setBusyFullDay] = useState(false);
  const [slotNotice, setSlotNotice] = useState<{
    type: 'warning' | 'success' | 'error';
    msg: BilingualMessage;
  } | null>(null);

  const openHourChoices = useMemo(() => {
    const set = new Set(OPEN_HOUR_OPTIONS);
    set.add(config.openHour);
    return Array.from(set).sort((a, b) => a - b);
  }, [config.openHour]);

  const closeHourChoices = useMemo(() => {
    const set = new Set(CLOSE_HOUR_OPTIONS);
    set.add(config.closeHour);
    return Array.from(set).sort((a, b) => a - b);
  }, [config.closeHour]);

  const blockedCountForDay = useMemo(
    () =>
      hourlySlots.filter((s) => isSlotBlocked(s.value, blockedDay.blockedHours)).length,
    [hourlySlots, blockedDay.blockedHours]
  );

  const totalBookedForDay = useMemo(
    () =>
      hourlySlots.reduce((sum, s) => sum + (dateSlotCounts[s.value] ?? 0), 0),
    [hourlySlots, dateSlotCounts]
  );

  const handleAddBay = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newBayName.trim();
    if (!trimmed) return;

    setBayFeedback(null);
    setSavingBays(true);
    try {
      const nextBays = [
        ...config.bays,
        {
          id: `bay_${Date.now()}`,
          name: trimmed,
          active: true,
        },
      ];
      await saveSlotConfigBays(config, nextBays);
      setNewBayName('');
      setBayFeedback({
        type: 'success',
        msg: {
          ar: `تم إضافة "${trimmed}" بنجاح`,
          en: `Added "${trimmed}" successfully`,
        },
      });
    } catch (err) {
      console.error('[Carz] Failed adding bay:', err);
      setBayFeedback({
        type: 'error',
        msg: {
          ar: 'تعذر إضافة المكان، جرب مرة أخرى',
          en: 'Could not add bay — please try again',
        },
      });
    } finally {
      setSavingBays(false);
    }
  };

  const handleToggleBayActive = async (bayId: string) => {
    setBayFeedback(null);
    setSavingBays(true);
    try {
      const nextBays = config.bays.map((b) =>
        b.id === bayId ? { ...b, active: !b.active } : b
      );
      await saveSlotConfigBays(config, nextBays);
      const nextActiveCount = nextBays.filter((b) => b.active).length;
      if (nextActiveCount === 0) {
        setBayFeedback({
          type: 'error',
          msg: {
            ar: 'تحذير: السعة الفعالة الآن 0 — لن يتمكن العملاء من حجز مواعيد جديدة',
            en: 'Warning: Active capacity is now 0 — customers cannot book new slots',
          },
        });
      }
    } catch (err) {
      console.error('[Carz] Failed toggling bay:', err);
      setBayFeedback({
        type: 'error',
        msg: {
          ar: 'تعذر تحديث حالة المكان',
          en: 'Could not update bay status',
        },
      });
    } finally {
      setSavingBays(false);
    }
  };

  const handleDeleteBay = async (bayId: string) => {
    if (config.bays.length <= 1) {
      setBayFeedback({
        type: 'error',
        msg: {
          ar: 'يجب الإبقاء على مكان غسيل واحد على الأقل (يمكنك تعطيله بدلاً من حذفه)',
          en: 'At least 1 bay must remain (you can disable it instead of removing)',
        },
      });
      setConfirmDeleteBayId(null);
      return;
    }

    setBayFeedback(null);
    setSavingBays(true);
    try {
      const nextBays = config.bays.filter((b) => b.id !== bayId);
      await saveSlotConfigBays(config, nextBays);
      setConfirmDeleteBayId(null);
      setBayFeedback({
        type: 'success',
        msg: {
          ar: 'تم حذف المكان وتحديث السعة الفورية',
          en: 'Bay removed and live capacity updated',
        },
      });
    } catch (err) {
      console.error('[Carz] Failed deleting bay:', err);
      setBayFeedback({
        type: 'error',
        msg: {
          ar: 'تعذر حذف المكان',
          en: 'Could not remove bay',
        },
      });
    } finally {
      setSavingBays(false);
    }
  };

  const handleSaveHours = async () => {
    setHoursFeedback(null);
    const effectiveClose = closeHourValue === 0 ? 24 : closeHourValue;
    if (effectiveClose === openHourValue) {
      setHoursFeedback({
        type: 'error',
        msg: {
          ar: 'ساعة الإغلاق يجب أن تختلف عن ساعة الفتح',
          en: 'Closing hour must be different from opening hour',
        },
      });
      return;
    }

    setSavingHours(true);
    try {
      await saveSlotConfigHours(
        config,
        openHourValue,
        effectiveClose,
        config.slotDurationMinutes || 60
      );
      setOpenHourDraft(null);
      setCloseHourDraft(null);
      setHoursFeedback({
        type: 'success',
        msg: {
          ar: 'تم حفظ مواعيد العمل وتحديث المواعيد للعملاء',
          en: 'Operating hours saved and synced live',
        },
      });
    } catch (err) {
      console.error('[Carz] Failed saving operating hours:', err);
      setHoursFeedback({
        type: 'error',
        msg: {
          ar: 'تعذر حفظ مواعيد العمل',
          en: 'Could not save operating hours',
        },
      });
    } finally {
      setSavingHours(false);
    }
  };

  const handleToggleFullDay = async () => {
    setSlotNotice(null);
    setBusyFullDay(true);
    const nextVal = !blockedDay.isFullDayBlocked;
    try {
      await setFullDayBlocked(selectedDate, nextVal, blockedDay);
      if (nextVal && totalBookedForDay > 0) {
        setSlotNotice({
          type: 'warning',
          msg: {
            ar: `تنبيه: يوجد ${totalBookedForDay} حجوزات حالية في هذا اليوم وستظل فعّالة؛ تم إغلاق الحجوزات الجديدة فقط.`,
            en: `Note: ${totalBookedForDay} existing bookings remain active for this day; new bookings are now blocked.`,
          },
        });
      } else {
        setSlotNotice({
          type: 'success',
          msg: nextVal
            ? {
                ar: `تم إغلاق الحجز ليوم ${selectedDate} بالكامل`,
                en: `Closed all bookings for ${selectedDate}`,
              }
            : {
                ar: `تم إعادة فتح الحجز ليوم ${selectedDate}`,
                en: `Reopened bookings for ${selectedDate}`,
              },
        });
      }
    } catch (err) {
      console.error('[Carz] Failed toggling full-day block:', err);
      setSlotNotice({
        type: 'error',
        msg: {
          ar: 'تعذر تحديث حالة اليوم',
          en: 'Could not update full-day status',
        },
      });
    } finally {
      setBusyFullDay(false);
    }
  };

  const handleToggleHour = async (slot: TimeSlotOption) => {
    const currentlyBlocked = isSlotBlocked(slot.value, blockedDay.blockedHours);
    const bookedCount = dateSlotCounts[slot.value] ?? 0;

    setSlotNotice(null);
    setBusySlotKey(slot.value);
    try {
      if (currentlyBlocked) {
        await unblockSlotHour(selectedDate, slot.value, blockedDay);
        setSlotNotice({
          type: 'success',
          msg: {
            ar: `تم فتح الساعة ${slot.ar} للحجز`,
            en: `Reopened ${slot.ar} for bookings`,
          },
        });
      } else {
        await blockSlotHour(selectedDate, slot.value, blockReason, blockedDay);
        if (bookedCount > 0) {
          setSlotNotice({
            type: 'warning',
            msg: {
              ar: `تنبيه: يوجد ${bookedCount} ${bookedCount === 1 ? 'حجز حالي' : 'حجوزات حالية'} لهذا الموعد وستظل فعّالة؛ تم إغلاق الحجوزات الجديدة فقط.`,
              en: `Note: ${bookedCount} existing ${bookedCount === 1 ? 'booking remains' : 'bookings remain'} active for this hour; new bookings are now blocked.`,
            },
          });
        } else {
          setSlotNotice({
            type: 'success',
            msg: {
              ar: `تم إغلاق الساعة ${slot.ar} بنجاح`,
              en: `Blocked ${slot.ar} successfully`,
            },
          });
        }
      }
    } catch (err) {
      console.error('[Carz] Failed toggling slot hour:', err);
      setSlotNotice({
        type: 'error',
        msg: {
          ar: 'تعذر تحديث حالة الساعة',
          en: 'Could not update slot hour',
        },
      });
    } finally {
      setBusySlotKey(null);
    }
  };

  if (loading) {
    return (
      <div className="carz-card rounded-2xl p-10 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header Summary Card */}
      <section className="carz-card rounded-2xl p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/35 text-[#38BDF8] flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <BilingualLabel
              ar="إدارة المواعيد والأماكن"
              en="Slots Management (Owner Only)"
              size="lg"
            />
          </div>

          <span
            className={`ltr-num shrink-0 rounded-xl px-3 py-1.5 text-[12px] font-black border ${
              activeBaysCount === 0
                ? 'bg-[#DC2626]/20 border-[#DC2626]/50 text-red-300'
                : 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
            }`}
          >
            {activeBaysCount} / {config.bays.length} Active Bays
          </span>
        </div>

        <p className="text-[12.5px] text-[#94A3B8] leading-relaxed">
          تحكم في عدد أماكن الغسيل (الطاقة الاستيعابية لكل ساعة)، ساعات العمل اليومية، وإغلاق أو فتح
          أيام وساعات محددة عند نقص العمالة أو الصيانة.
        </p>

        {activeBaysCount === 0 && (
          <div
            role="alert"
            className="rounded-xl bg-[#DC2626]/15 border border-[#DC2626]/50 px-3.5 py-2.5 flex items-center gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <BilingualLabel
              ar="تحذير: لا يوجد أي مكان غسيل نشط حالياً! لن يتمكن العملاء من حجز مواعيد جديدة."
              en="Warning: 0 active bays — customers cannot book any scheduled time slots."
              size="xs"
              arClassName="text-red-200"
              enClassName="text-red-200/75"
            />
          </div>
        )}
      </section>

      {/* SECTION A: Wash Bays & Operating Hours */}
      <section className="carz-card rounded-2xl p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <BilingualLabel
            ar="إدارة أماكن الغسيل"
            en="Wash Bays & Capacity"
            size="md"
          />
          <span className="ltr-num text-[11.5px] font-bold text-[#38BDF8]">
            Max {activeBaysCount} {activeBaysCount === 1 ? 'car' : 'cars'}/hr
          </span>
        </div>

        {/* + Add Spot / Bay Form */}
        <form onSubmit={(e) => void handleAddBay(e)} className="flex items-center gap-2">
          <input
            id="slots-new-bay-input"
            type="text"
            value={newBayName}
            onChange={(e) => setNewBayName(e.target.value)}
            placeholder="مثال: Bay 5 / حارة 5"
            maxLength={40}
            className="carz-input flex-1 min-w-0 rounded-xl px-3.5 py-2.5 text-[16px]"
          />
          <button
            id="slots-add-bay-btn"
            type="submit"
            disabled={savingBays || !newBayName.trim()}
            className="shrink-0 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] disabled:opacity-45 text-[#0B0E14] px-4 py-2.5 font-extrabold text-[13.5px] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {savingBays ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4 stroke-[2.5]" />
            )}
            <span>إضافة</span>
          </button>
        </form>

        {/* Bays List */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {config.bays.map((bay) => {
            const isConfirming = confirmDeleteBayId === bay.id;
            return (
              <div
                key={bay.id}
                className={`rounded-xl p-3 border transition-colors flex flex-col gap-2.5 ${
                  bay.active
                    ? 'bg-[#101622] border-[#263042]'
                    : 'bg-[#0E1118] border-[#1E2635] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[14px] font-extrabold text-white truncate">
                      {bay.name}
                    </p>
                    <p
                      className={`text-[11px] font-bold ${
                        bay.active ? 'text-[#10B981]' : 'text-[#94A3B8]'
                      }`}
                    >
                      {bay.active ? 'متاح • Active' : 'معطل • Disabled'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {/* Active/Paused Toggle Switch */}
                    <button
                      type="button"
                      disabled={savingBays}
                      onClick={() => void handleToggleBayActive(bay.id)}
                      aria-label={bay.active ? `Disable ${bay.name}` : `Enable ${bay.name}`}
                      aria-pressed={bay.active}
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center cursor-pointer disabled:opacity-50 ${
                        bay.active
                          ? 'bg-[#10B981] justify-start'
                          : 'bg-[#263042] justify-end'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
                    </button>

                    {/* Remove Bay Button */}
                    <button
                      type="button"
                      disabled={savingBays}
                      onClick={() =>
                        setConfirmDeleteBayId(isConfirming ? null : bay.id)
                      }
                      aria-label={`Remove ${bay.name}`}
                      className="w-8 h-8 rounded-lg bg-[#0B0E14] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isConfirming && (
                  <div className="rounded-lg bg-[#DC2626]/12 border border-[#DC2626]/40 px-2.5 py-2 flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-bold text-red-200">
                      تأكيد الحذف؟ • Remove?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={savingBays}
                        onClick={() => void handleDeleteBay(bay.id)}
                        className="rounded-md bg-[#DC2626] hover:bg-red-500 text-white px-2.5 py-1 text-[11px] font-black cursor-pointer disabled:opacity-50"
                      >
                        حذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteBayId(null)}
                        className="rounded-md bg-[#0B0E14] border border-[#263042] text-[#94A3B8] px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {bayFeedback && (
          <div
            role="status"
            className={`rounded-xl px-3.5 py-2.5 border text-[12px] ${
              bayFeedback.type === 'success'
                ? 'bg-[#10B981]/12 border-[#10B981]/40 text-[#10B981]'
                : 'bg-[#DC2626]/12 border-[#DC2626]/40 text-red-300'
            }`}
          >
            <BilingualLabel
              ar={bayFeedback.msg.ar}
              en={bayFeedback.msg.en}
              size="xs"
              arClassName={
                bayFeedback.type === 'success' ? 'text-[#10B981]' : 'text-red-300'
              }
            />
          </div>
        )}

        {/* Operating Hours Control */}
        <div className="border-t border-[#263042] pt-4 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#38BDF8] shrink-0" />
            <BilingualLabel ar="مواعيد العمل اليومية" en="Operating Hours" size="sm" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-bold text-[#94A3B8]">
                ساعة الفتح • Opening Hour
              </span>
              <select
                id="slots-open-hour-select"
                value={openHourValue}
                onChange={(e) => setOpenHourDraft(Number(e.target.value))}
                dir="ltr"
                className="carz-input rounded-xl px-3 py-2.5 text-[16px] font-bold ltr-num"
              >
                {openHourChoices.map((h) => (
                  <option key={h} value={h} className="bg-[#0B0E14] text-white">
                    {formatHourNumberLabel(h)}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-bold text-[#94A3B8]">
                ساعة الإغلاق • Closing Hour
              </span>
              <select
                id="slots-close-hour-select"
                value={closeHourValue}
                onChange={(e) => setCloseHourDraft(Number(e.target.value))}
                dir="ltr"
                className="carz-input rounded-xl px-3 py-2.5 text-[16px] font-bold ltr-num"
              >
                {closeHourChoices.map((h) => (
                  <option key={h} value={h} className="bg-[#0B0E14] text-white">
                    {formatHourNumberLabel(h)}
                    {h === 24 ? ' (Midnight)' : h > 24 ? ' (+1 day)' : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <button
            id="slots-save-hours-btn"
            type="button"
            disabled={savingHours || !hoursDirty}
            onClick={() => void handleSaveHours()}
            className="w-full sm:w-auto self-start rounded-xl bg-[#DC2626] hover:bg-red-500 disabled:opacity-45 text-white px-5 py-2.5 font-extrabold text-[13.5px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {savingHours ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>حفظ مواعيد العمل • Save Hours</span>
          </button>

          {hoursFeedback && (
            <div
              role="status"
              className={`rounded-xl px-3.5 py-2.5 border ${
                hoursFeedback.type === 'success'
                  ? 'bg-[#10B981]/12 border-[#10B981]/40'
                  : 'bg-[#DC2626]/12 border-[#DC2626]/40'
              }`}
            >
              <BilingualLabel
                ar={hoursFeedback.msg.ar}
                en={hoursFeedback.msg.en}
                size="xs"
                arClassName={
                  hoursFeedback.type === 'success' ? 'text-[#10B981]' : 'text-red-300'
                }
              />
            </div>
          )}
        </div>
      </section>

      {/* SECTION B: Block / Unblock Specific Hours & Full Day */}
      <section className="carz-card rounded-2xl p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <BilingualLabel
            ar="إغلاق وفتح الساعات"
            en="Block / Unblock Hours"
            size="md"
          />
          <div className="flex items-center gap-2">
            <span className="ltr-num rounded-lg bg-[#0B0E14] border border-[#263042] px-2.5 py-1 text-[11px] font-bold text-[#94A3B8]">
              {totalBookedForDay} Booked
            </span>
            {blockedDay.isFullDayBlocked ? (
              <span className="rounded-lg bg-[#DC2626]/20 border border-[#DC2626]/45 px-2.5 py-1 text-[11px] font-black text-red-300">
                مغلق بالكامل
              </span>
            ) : blockedCountForDay > 0 ? (
              <span className="ltr-num rounded-lg bg-amber-500/15 border border-amber-400/40 px-2.5 py-1 text-[11px] font-black text-amber-300">
                {blockedCountForDay} Blocked
              </span>
            ) : null}
          </div>
        </div>

        {/* Date Picker + Today / Tomorrow Quick Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedDate(todayKey);
                setSlotNotice(null);
              }}
              className={`rounded-xl px-3.5 py-2.5 border text-[13px] font-extrabold transition-colors cursor-pointer ${
                selectedDate === todayKey
                  ? 'bg-[#38BDF8] border-[#38BDF8] text-[#0B0E14]'
                  : 'bg-[#0B0E14] border-[#263042] text-white hover:border-[#36455E]'
              }`}
            >
              اليوم • Today
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedDate(tomorrowKey);
                setSlotNotice(null);
              }}
              className={`rounded-xl px-3.5 py-2.5 border text-[13px] font-extrabold transition-colors cursor-pointer ${
                selectedDate === tomorrowKey
                  ? 'bg-[#38BDF8] border-[#38BDF8] text-[#0B0E14]'
                  : 'bg-[#0B0E14] border-[#263042] text-white hover:border-[#36455E]'
              }`}
            >
              غداً • Tomorrow
            </button>
          </div>

          <input
            id="slots-date-picker"
            type="date"
            dir="ltr"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) {
                setSelectedDate(e.target.value);
                setSlotNotice(null);
              }
            }}
            className="carz-input sm:ms-auto rounded-xl px-3.5 py-2 text-[16px] font-bold ltr-num"
          />
        </div>

        {/* Block Entire Day Toggle */}
        <button
          id="slots-block-full-day-toggle"
          type="button"
          disabled={busyFullDay || blockedLoading}
          onClick={() => void handleToggleFullDay()}
          aria-pressed={blockedDay.isFullDayBlocked}
          className={`w-full rounded-2xl p-3.5 border flex items-center justify-between gap-3 transition-all cursor-pointer disabled:opacity-55 ${
            blockedDay.isFullDayBlocked
              ? 'bg-[#DC2626]/18 border-[#DC2626] shadow-[0_0_20px_-10px_rgba(220,38,38,0.65)]'
              : 'bg-[#101622] border-[#263042] hover:border-[#36455E]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                blockedDay.isFullDayBlocked
                  ? 'bg-[#DC2626]/25 text-red-300'
                  : 'bg-[#263042]/60 text-[#94A3B8]'
              }`}
            >
              <Ban className="w-5 h-5" />
            </div>
            <div className="flex flex-col items-start text-start min-w-0">
              <BilingualLabel
                ar="إغلاق اليوم بالكامل"
                en="Block Entire Day"
                size="sm"
                arClassName={blockedDay.isFullDayBlocked ? 'text-red-300' : 'text-white'}
              />
              <span className="ltr-num text-[11px] text-[#94A3B8] mt-0.5">
                {selectedDate}
              </span>
            </div>
          </div>

          <span
            className={`w-12 h-6.5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
              blockedDay.isFullDayBlocked
                ? 'bg-[#DC2626] justify-start'
                : 'bg-[#263042] justify-end'
            }`}
          >
            {busyFullDay ? (
              <Loader2 className="w-4 h-4 animate-spin text-white mx-auto" />
            ) : (
              <span className="w-5.5 h-5.5 rounded-full bg-white shadow-sm block" />
            )}
          </span>
        </button>

        {/* Optional Short Reason Input Applied When Blocking an Hour */}
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-bold text-[#94A3B8]">
            سبب الإغلاق (اختياري) • Reason when blocking (optional)
          </span>
          <input
            id="slots-block-reason-input"
            type="text"
            value={blockReason}
            onChange={(e) => setBlockReason(e.target.value)}
            placeholder="مثال: لا يوجد عمال / صيانة • No workers / Maintenance"
            maxLength={60}
            className="carz-input rounded-xl px-3.5 py-2.5 text-[16px]"
          />
        </label>

        {/* Non-blocking Toast / Notice */}
        {slotNotice && (
          <div
            role="status"
            className={`rounded-xl px-3.5 py-3 border flex items-start gap-2.5 ${
              slotNotice.type === 'warning'
                ? 'bg-amber-500/12 border-amber-400/50'
                : slotNotice.type === 'success'
                  ? 'bg-[#10B981]/12 border-[#10B981]/45'
                  : 'bg-[#DC2626]/12 border-[#DC2626]/45'
            }`}
          >
            {slotNotice.type === 'warning' ? (
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            ) : slotNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
            ) : (
              <Ban className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            )}
            <BilingualLabel
              ar={slotNotice.msg.ar}
              en={slotNotice.msg.en}
              size="xs"
              arClassName={
                slotNotice.type === 'warning'
                  ? 'text-amber-200'
                  : slotNotice.type === 'success'
                    ? 'text-[#10B981]'
                    : 'text-red-300'
              }
            />
          </div>
        )}

        {/* Hourly Slots Grid */}
        {blockedLoading ? (
          <div className="py-8 flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#38BDF8]" />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {hourlySlots.map((slot) => {
              const isBlocked = isSlotBlocked(slot.value, blockedDay.blockedHours);
              const reason = getSlotBlockReason(slot.value, blockedDay.reasons);
              const bookedCount = dateSlotCounts[slot.value] ?? 0;
              const isBusy = busySlotKey === slot.value;
              const isClosed = blockedDay.isFullDayBlocked || isBlocked;

              return (
                <div
                  key={slot.value}
                  className={`rounded-xl p-3 border flex flex-col gap-2.5 transition-colors ${
                    isBlocked
                      ? 'bg-[#221216] border-[#DC2626]/55'
                      : blockedDay.isFullDayBlocked
                        ? 'bg-[#171216] border-[#DC2626]/30 opacity-75'
                        : 'bg-[#101622] border-[#263042]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="ltr-num text-[14.5px] font-black text-white leading-tight">
                        {slot.rangeLabel ?? slot.ar}
                      </p>
                      <p className="ltr-num text-[11.5px] font-bold text-[#94A3B8] mt-1">
                        {bookedCount} / {activeBaysCount} Booked
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-black ${
                        isClosed
                          ? 'bg-[#DC2626]/20 text-red-300 border border-[#DC2626]/40'
                          : 'bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/35'
                      }`}
                    >
                      {isBlocked
                        ? 'مغلق • Blocked'
                        : blockedDay.isFullDayBlocked
                          ? 'اليوم مغلق'
                          : 'متاح • Open'}
                    </span>
                  </div>

                  {isBlocked && reason && (
                    <p className="text-[11px] font-semibold text-red-200/85 bg-[#0B0E14]/60 rounded-lg px-2 py-1 truncate">
                      {reason}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleToggleHour(slot)}
                    className={`w-full rounded-lg py-2 px-3 text-[12px] font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
                      isBlocked
                        ? 'bg-[#10B981]/20 hover:bg-[#10B981]/30 border border-[#10B981]/45 text-[#10B981]'
                        : 'bg-[#DC2626]/18 hover:bg-[#DC2626]/30 border border-[#DC2626]/45 text-red-300'
                    }`}
                  >
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isBlocked ? (
                      <>
                        <Unlock className="w-3.5 h-3.5" />
                        <span>فتح • Unblock</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>إغلاق • Block</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
