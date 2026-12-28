import { useState } from 'react';
import { Calendar, CalendarRange } from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import type {
  ReportRangeMode,
  ResolvedReportRange,
} from '../../lib/reportDateRange';

const PRESETS: Array<{ id: ReportRangeMode; ar: string; en: string }> = [
  { id: 'today', ar: 'اليوم', en: 'Today' },
  { id: 'yesterday', ar: 'أمس', en: 'Yesterday' },
  { id: 'this_week', ar: 'الأسبوع', en: 'Week' },
  { id: 'this_month', ar: 'الشهر', en: 'Month' },
  { id: 'custom', ar: 'مخصص', en: 'Range' },
];

interface ReportDateFilterProps {
  mode: ReportRangeMode;
  onModeChange: (mode: ReportRangeMode) => void;
  customStart: string;
  customEnd: string;
  onCustomRangeApply: (start: string, end: string) => void;
  range: ResolvedReportRange;
  idPrefix?: string;
}

export function ReportDateFilter({
  mode,
  onModeChange,
  customStart,
  customEnd,
  onCustomRangeApply,
  range,
  idPrefix = 'report',
}: ReportDateFilterProps) {
  const [draftStart, setDraftStart] = useState(customStart);
  const [draftEnd, setDraftEnd] = useState(customEnd);
  const [validationMsg, setValidationMsg] = useState<string | null>(null);

  const handleSelectMode = (nextMode: ReportRangeMode) => {
    setValidationMsg(null);
    if (nextMode === 'custom') {
      setDraftStart(range.startDate);
      setDraftEnd(range.endDate);
    }
    onModeChange(nextMode);
  };

  const handleFromChange = (nextFrom: string) => {
    if (!nextFrom) return;
    setDraftStart(nextFrom);
    if (nextFrom > draftEnd) {
      setDraftEnd(nextFrom);
      setValidationMsg('تم ضبط تاريخ "إلى" ليتطابق مع "من" • End adjusted to match Start');
      onCustomRangeApply(nextFrom, nextFrom);
    } else {
      setValidationMsg(null);
      onCustomRangeApply(nextFrom, draftEnd);
    }
  };

  const handleToChange = (nextTo: string) => {
    if (!nextTo) return;
    if (nextTo < draftStart) {
      setDraftEnd(draftStart);
      setValidationMsg('لا يمكن أن يكون "إلى" قبل "من" • End date cannot be before Start date');
      onCustomRangeApply(draftStart, draftStart);
    } else {
      setDraftEnd(nextTo);
      setValidationMsg(null);
      onCustomRangeApply(draftStart, nextTo);
    }
  };

  const handleApplyClick = () => {
    const safeStart = draftStart || range.startDate;
    const safeEnd = !draftEnd || draftEnd < safeStart ? safeStart : draftEnd;
    setDraftStart(safeStart);
    setDraftEnd(safeEnd);
    setValidationMsg(null);
    onCustomRangeApply(safeStart, safeEnd);
  };

  return (
    <div className="flex flex-col gap-2.5 print:hidden">
      {/* 5-Mode Preset Bar */}
      <div className="grid grid-cols-5 gap-1.5">
        {PRESETS.map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              id={`${idPrefix}-range-${item.id}`}
              type="button"
              onClick={() => handleSelectMode(item.id)}
              aria-pressed={active}
              className={`rounded-xl py-2 px-1 border flex flex-col items-center justify-center transition-all cursor-pointer min-w-0 ${
                active
                  ? 'bg-[#DC2626] border-[#DC2626] text-white shadow-[0_6px_16px_-6px_rgba(220,38,38,0.55)]'
                  : 'bg-[#141923] border-[#263042] hover:border-[#36455E]'
              }`}
            >
              <BilingualLabel
                ar={item.ar}
                en={item.en}
                size="xs"
                align="center"
                arClassName="whitespace-nowrap text-[11px] sm:text-[12px]"
                enClassName={`whitespace-nowrap text-[9px] sm:text-[10px] ${
                  active ? 'text-white/80' : 'text-[#94A3B8]/70'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Custom From -> To Range Picker */}
      {mode === 'custom' && (
        <div className="rounded-2xl bg-[#141923] border border-[#263042] p-3 flex flex-col gap-2.5">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1 min-w-0">
              <span className="text-[11px] font-bold text-[#94A3B8] flex items-center gap-1">
                <Calendar className="w-3 h-3 text-[#38BDF8]" />
                من • From
              </span>
              <input
                id={`${idPrefix}-custom-from`}
                type="date"
                dir="ltr"
                value={draftStart}
                max={draftEnd || undefined}
                onChange={(e) => handleFromChange(e.target.value)}
                className="carz-input rounded-xl px-2.5 py-2 text-[15px] sm:text-[14px] font-bold ltr-num w-full"
              />
            </label>

            <label className="flex flex-col gap-1 min-w-0">
              <span className="text-[11px] font-bold text-[#94A3B8] flex items-center gap-1">
                <Calendar className="w-3 h-3 text-[#38BDF8]" />
                إلى • To
              </span>
              <input
                id={`${idPrefix}-custom-to`}
                type="date"
                dir="ltr"
                value={draftEnd}
                min={draftStart || undefined}
                onChange={(e) => handleToChange(e.target.value)}
                className="carz-input rounded-xl px-2.5 py-2 text-[15px] sm:text-[14px] font-bold ltr-num w-full"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            {validationMsg ? (
              <span className="text-[11px] font-bold text-amber-300">{validationMsg}</span>
            ) : (
              <span className="text-[11px] font-semibold text-[#94A3B8]">
                التوقيت: القاهرة (Africa/Cairo)
              </span>
            )}

            <button
              id={`${idPrefix}-custom-apply`}
              type="button"
              onClick={handleApplyClick}
              className="rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B0E14] px-4 py-1.5 text-[12px] font-black transition-colors cursor-pointer ms-auto"
            >
              تطبيق • Apply
            </button>
          </div>
        </div>
      )}

      {/* Active Range Badge */}
      <div
        id={`${idPrefix}-active-range-badge`}
        className="rounded-xl bg-[#131C2B] border border-[#38BDF8]/35 px-3.5 py-2 flex items-center justify-between gap-2 flex-wrap text-[11.5px]"
      >
        <span className="inline-flex items-center gap-1.5 font-extrabold text-[#38BDF8]">
          <CalendarRange className="w-3.5 h-3.5 shrink-0" />
          عرض الفترة: <span className="text-white">{range.displayAr}</span>
          {mode === 'this_week' && (
            <span className="text-[#94A3B8] font-semibold">(آخر 7 أيام)</span>
          )}
        </span>
        <span dir="ltr" className="text-[#CBD5E1] font-semibold">
          Showing: <span className="text-white font-bold">{range.displayEn}</span>
        </span>
      </div>
    </div>
  );
}
