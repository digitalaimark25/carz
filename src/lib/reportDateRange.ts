import {
  addDaysToDateKey,
  getCairoDayBoundaryMs,
} from './storeInfo';

export type ReportRangeMode =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'this_month'
  | 'custom';

export interface ResolvedReportRange {
  mode: ReportRangeMode;
  startDate: string; // YYYY-MM-DD (Cairo)
  endDate: string; // YYYY-MM-DD (Cairo)
  startMs: number; // 00:00:00.000 Africa/Cairo
  endMs: number; // 23:59:59.999 Africa/Cairo
  isSingleDay: boolean;
  fileDateTag: string; // YYYY-MM-DD or YYYY-MM-DD_to_YYYY-MM-DD
  displayEn: string;
  displayAr: string;
  headerLabel: string;
}

function formatDateBadgeEn(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d, 12, 0, 0)));
}

function formatDateBadgeAr(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Intl.DateTimeFormat('ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d, 12, 0, 0)));
}

export function resolveReportDateRange(
  mode: ReportRangeMode,
  todayKey: string,
  customStart: string,
  customEnd: string
): ResolvedReportRange {
  let startDate = todayKey;
  let endDate = todayKey;

  if (mode === 'yesterday') {
    const yest = addDaysToDateKey(todayKey, -1);
    startDate = yest;
    endDate = yest;
  } else if (mode === 'this_week') {
    // Last 7 days including today (Africa/Cairo)
    startDate = addDaysToDateKey(todayKey, -6);
    endDate = todayKey;
  } else if (mode === 'this_month') {
    startDate = `${todayKey.slice(0, 7)}-01`;
    endDate = todayKey;
  } else if (mode === 'custom') {
    const safeStart = customStart || todayKey;
    const safeEnd = customEnd || safeStart;
    startDate = safeStart <= safeEnd ? safeStart : safeEnd;
    endDate = safeEnd >= safeStart ? safeEnd : safeStart;
  }

  const isSingleDay = startDate === endDate;
  const startEn = formatDateBadgeEn(startDate);
  const endEn = formatDateBadgeEn(endDate);
  const startAr = formatDateBadgeAr(startDate);
  const endAr = formatDateBadgeAr(endDate);

  const displayEn = isSingleDay ? startEn : `${startEn} – ${endEn}`;
  const displayAr = isSingleDay ? startAr : `${startAr} – ${endAr}`;
  const fileDateTag = isSingleDay ? startDate : `${startDate}_to_${endDate}`;
  const headerLabel = `${displayEn} | ${displayAr}`;

  return {
    mode,
    startDate,
    endDate,
    startMs: getCairoDayBoundaryMs(startDate, false),
    endMs: getCairoDayBoundaryMs(endDate, true),
    isSingleDay,
    fileDateTag,
    displayEn,
    displayAr,
    headerLabel,
  };
}
