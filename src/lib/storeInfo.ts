export const CARZ_STORE = {
  brandEn: 'Carz',
  brandAr: 'كارز',
  locationShortAr: 'مصر الجديدة • الميريلاند',
  locationShortEn: 'Heliopolis • Merryland',
  addressAr: '34 شارع الحجاز، مصر الجديدة (بجوار الميريلاند)، القاهرة',
  addressEn: '34 El Hegaz St, Heliopolis (near Merryland), Cairo',
  hoursAr: 'شغالين كل يوم 12:00 PM – 12:00 AM',
  hoursEn: 'Open Daily 12:00 PM – 12:00 AM',
  hoursCompact: '12:00 PM – 12:00 AM',
  phoneDisplay: '010 40015114',
  phoneHref: 'tel:01040015114',
  whatsappHref: 'https://wa.me/201040015114',
  stampsForFreeWash: 5,
  maxCarsPerSlot: 4,
  bookingDaysAhead: 2, // Today + 2 days upfront (3 days total)
} as const;

export interface BookingDayOption {
  dateKey: string; // YYYY-MM-DD (local)
  ar: string;
  en: string;
  shortDate: string; // e.g., "Dec 2"
  isToday: boolean;
}

export interface TimeSlotOption {
  value: string;
  ar: string;
  en: string;
  rangeLabel?: string; // e.g., "12:30 – 1:30 PM"
  isWalkIn?: boolean;
}

export const CAIRO_TIMEZONE = 'Africa/Cairo';

export interface CairoNowParts {
  dateKey: string; // YYYY-MM-DD
  hour: number; // 0..23
  minute: number; // 0..59
  totalMinutes: number; // 0..1439
}

/**
 * Returns the current date & time components in Africa/Cairo timezone
 * regardless of the user's device timezone.
 */
export function getCairoNowParts(now = new Date()): CairoNowParts {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: CAIRO_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';

  const year = pick('year');
  const month = pick('month');
  const day = pick('day');
  let hour = Number(pick('hour'));
  if (hour === 24) hour = 0;
  const minute = Number(pick('minute'));

  return {
    dateKey: `${year}-${month}-${day}`,
    hour,
    minute,
    totalMinutes: hour * 60 + minute,
  };
}

export function getCairoDateKey(now = new Date()): string {
  return getCairoNowParts(now).dateKey;
}

/**
 * Adds `daysOffset` calendar days to a `YYYY-MM-DD` date key safely without timezone drift.
 */
export function addDaysToDateKey(dateKey: string, daysOffset: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + daysOffset));
  const year = utc.getUTCFullYear();
  const month = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const day = String(utc.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getTimeZoneOffsetMs(utcMs: number, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(new Date(utcMs));
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  let hour = pick('hour');
  if (hour === 24) hour = 0;
  const wallAsUtc = Date.UTC(
    pick('year'),
    pick('month') - 1,
    pick('day'),
    hour,
    pick('minute'),
    pick('second'),
    ((utcMs % 1000) + 1000) % 1000
  );
  return wallAsUtc - utcMs;
}

/**
 * Computes exact UTC epoch ms for 00:00:00.000 (or 23:59:59.999) of `dateKey`
 * ("YYYY-MM-DD") in the Africa/Cairo timezone, DST-safe.
 */
export function getCairoDayBoundaryMs(dateKey: string, endOfDay = false): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utcGuess = Date.UTC(
    y,
    m - 1,
    d,
    endOfDay ? 23 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 999 : 0
  );
  const initialOffset = getTimeZoneOffsetMs(utcGuess, CAIRO_TIMEZONE);
  const candidate = utcGuess - initialOffset;
  const refinedOffset = getTimeZoneOffsetMs(candidate, CAIRO_TIMEZONE);
  return utcGuess - refinedOffset;
}

/**
 * Formats a Date as `DD/MM/YYYY — HH:MM AM/PM` in Africa/Cairo local time.
 */
export function formatDateTimeCairo(date: Date): string {
  const datePart = new Intl.DateTimeFormat('en-GB', {
    timeZone: CAIRO_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
  const timePart = new Intl.DateTimeFormat('en-US', {
    timeZone: CAIRO_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return `${datePart} — ${timePart}`;
}

export function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Returns Today + 2 days upfront (3 bookable days total) anchored to Africa/Cairo time.
 */
export function buildBookingDays(baseDate = new Date()): BookingDayOption[] {
  const todayKey = getCairoDateKey(baseDate);
  const days: BookingDayOption[] = [];

  for (let offset = 0; offset <= CARZ_STORE.bookingDaysAhead; offset += 1) {
    const dateKey = addDaysToDateKey(todayKey, offset);
    const [y, m, d] = dateKey.split('-').map(Number);
    const displayDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const shortDate = displayDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });

    if (offset === 0) {
      days.push({
        dateKey,
        ar: 'النهاردة',
        en: `Today • ${shortDate}`,
        shortDate,
        isToday: true,
      });
    } else if (offset === 1) {
      days.push({
        dateKey,
        ar: 'بكرة',
        en: `Tomorrow • ${shortDate}`,
        shortDate,
        isToday: false,
      });
    } else {
      const weekdayEn = displayDate.toLocaleDateString('en-US', {
        weekday: 'short',
        timeZone: 'UTC',
      });
      days.push({
        dateKey,
        ar: 'بعد بكرة',
        en: `${weekdayEn} • ${shortDate}`,
        shortDate,
        isToday: false,
      });
    }
  }

  return days;
}

/**
 * Parses a slot time string ("12:30 PM", "2:00 PM", "12:30 AM") into minutes since
 * the start of the operating day (1440+ for after-midnight AM slots).
 */
export function getSlotStartMinutesFromOperatingDay(slotTime: string): number | null {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(slotTime.trim());
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3].toUpperCase();
  if (period === 'PM' && hour !== 12) hour += 12;
  if (period === 'AM' && hour === 12) hour = 0;

  // Late-night AM slots (e.g. 12:00 AM, 12:30 AM, 1:00 AM) belong to end of operating day
  const isAfterMidnight = period === 'AM' && hour < 6;
  return (isAfterMidnight ? hour + 24 : hour) * 60 + minute;
}

/**
 * Returns true if the given (slotDate, slotTime) is earlier than or equal to
 * the current time in Africa/Cairo.
 */
export function isSlotPassedInCairo(
  slotDate: string,
  slotTime: string,
  now = new Date()
): boolean {
  const cairoNow = getCairoNowParts(now);

  if (slotDate < cairoNow.dateKey) return true;
  if (slotDate > cairoNow.dateKey) return false;

  if (slotTime === 'Walk-in Now') return false;

  const slotMins = getSlotStartMinutesFromOperatingDay(slotTime);
  if (slotMins === null) return false;

  return slotMins <= cairoNow.totalMinutes;
}

/**
 * Formats a stored `YYYY-MM-DD` dateKey into a compact bilingual day label for tickets.
 */
export function formatSlotDateBadge(dateKey?: string): string | null {
  if (!dateKey) return null;
  const todayKey = getCairoDateKey(new Date());
  if (dateKey === todayKey) return 'النهاردة';

  if (dateKey === addDaysToDateKey(todayKey, 1)) return 'بكرة';
  if (dateKey === addDaysToDateKey(todayKey, 2)) return 'بعد بكرة';

  return dateKey;
}

export function formatHourFromMinutes(totalMins: number): string {
  const normalized = ((totalMins % (24 * 60)) + 24 * 60) % (24 * 60);
  const hour24 = Math.floor(normalized / 60);
  const minute = normalized % 60;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`;
}

export function formatHourNumberLabel(hourVal: number): string {
  return formatHourFromMinutes(Math.round(hourVal * 60));
}

export const WALK_IN_SLOT: TimeSlotOption = {
  value: 'Walk-in Now',
  ar: 'دلوقتي',
  en: 'Walk-in Now',
  isWalkIn: true,
};

export type WalkInUnavailableReason =
  | 'open'
  | 'outside_hours'
  | 'owner_blocked'
  | 'no_active_bays';

export interface WalkInAvailability {
  available: boolean;
  reason: WalkInUnavailableReason;
  openLabel: string;
  closeLabel: string;
  openLabelAr: string;
  closeLabelAr: string;
}

/**
 * Normalizes a stored closing hour value so `0` (midnight) becomes `24`.
 */
export function normalizeCloseHour(closeHour: number): number {
  return closeHour === 0 ? 24 : closeHour;
}

/**
 * Formats an hour number (e.g., 12, 24, 0, 14.5) into natural Egyptian Arabic label.
 */
export function formatHourLabelAr(hourVal: number): string {
  const totalMins = ((Math.round(hourVal * 60) % (24 * 60)) + 24 * 60) % (24 * 60);
  const hour24 = Math.floor(totalMins / 60);
  const minute = totalMins % 60;
  const minPart = minute > 0 ? `:${String(minute).padStart(2, '0')}` : '';

  if (hour24 === 0 && minute === 0) return '12 منتصف الليل';
  if (hour24 === 12 && minute === 0) return '12 ظهراً';
  if (hour24 === 0) return `12${minPart} صباحاً`;
  if (hour24 < 12) return `${hour24}${minPart} صباحاً`;
  if (hour24 === 12) return `12${minPart} ظهراً`;
  return `${hour24 - 12}${minPart} مساءً`;
}

/**
 * Evaluates whether Customer "Walk-in" booking is available right now in `Africa/Cairo`.
 * Strictly checks:
 * 1. Operating hours (`openHour`..`effectiveClose`, normalizing `0` -> `24`, supporting overnight hours).
 * 2. Owner blocks on `blocked_slots/{todayCairoDate}` (full day OR current `HH:00` hour).
 * 3. Active wash bays count (`bays.filter(b => b.active).length > 0`).
 */
export function getWalkInAvailability(
  slotConfig?: {
    openHour?: number;
    closeHour?: number;
    bays?: Array<{ active: boolean }>;
  } | null,
  todayBlockedSlots?: {
    date?: string;
    isFullDayBlocked?: boolean;
    blockedHours?: string[];
  } | null,
  now = new Date()
): WalkInAvailability {
  const hourFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: CAIRO_TIMEZONE,
    hour: '2-digit',
    hour12: false,
  });
  const rawHourStr = hourFormatter.format(now);
  const normalizedHourStr = rawHourStr === '24' ? '00' : rawHourStr;
  const currentHour = Number(normalizedHourStr);
  const cairoParts = getCairoNowParts(now);
  const currentTotalHours = currentHour + cairoParts.minute / 60;

  const openHour =
    slotConfig && typeof slotConfig.openHour === 'number' && Number.isFinite(slotConfig.openHour)
      ? slotConfig.openHour
      : 12;
  const rawClose =
    slotConfig && typeof slotConfig.closeHour === 'number' && Number.isFinite(slotConfig.closeHour)
      ? slotConfig.closeHour
      : 24;
  const effectiveClose = normalizeCloseHour(rawClose);

  const openLabel = formatHourNumberLabel(openHour);
  const closeLabel = formatHourNumberLabel(effectiveClose);
  const openLabelAr = formatHourLabelAr(openHour);
  const closeLabelAr = formatHourLabelAr(effectiveClose);

  // 1. Operating Hours Check
  let withinHours = false;
  if (openHour < effectiveClose) {
    withinHours = currentTotalHours >= openHour && currentTotalHours < effectiveClose;
  } else if (openHour > effectiveClose) {
    // Overnight hours crossing midnight (e.g., 12 -> 2)
    withinHours = currentTotalHours >= openHour || currentTotalHours < effectiveClose;
  }

  if (!withinHours) {
    return {
      available: false,
      reason: 'outside_hours',
      openLabel,
      closeLabel,
      openLabelAr,
      closeLabelAr,
    };
  }

  // 2. Owner Block Check (only when blocked doc matches today in Cairo or omits date)
  const blockMatchesToday =
    todayBlockedSlots &&
    (!todayBlockedSlots.date || todayBlockedSlots.date === cairoParts.dateKey);

  if (blockMatchesToday) {
    const currentHourStr = `${String(currentHour).padStart(2, '0')}:00`;
    const currentHour12 = formatHourNumberLabel(currentHour);
    const blockedHours = todayBlockedSlots.blockedHours ?? [];
    if (
      todayBlockedSlots.isFullDayBlocked === true ||
      blockedHours.includes(currentHourStr) ||
      isSlotBlocked(currentHour12, blockedHours)
    ) {
      return {
        available: false,
        reason: 'owner_blocked',
        openLabel,
        closeLabel,
        openLabelAr,
        closeLabelAr,
      };
    }
  }

  // 3. Active Bays Check
  if (Array.isArray(slotConfig?.bays)) {
    const hasActiveBay = slotConfig.bays.some((b) => b.active === true);
    if (!hasActiveBay) {
      return {
        available: false,
        reason: 'no_active_bays',
        openLabel,
        closeLabel,
        openLabelAr,
        closeLabelAr,
      };
    }
  }

  return {
    available: true,
    reason: 'open',
    openLabel,
    closeLabel,
    openLabelAr,
    closeLabelAr,
  };
}

export function isWalkInAvailableNow(
  slotConfig?: {
    openHour?: number;
    closeHour?: number;
    bays?: Array<{ active: boolean }>;
  } | null,
  todayBlockedSlots?: {
    date?: string;
    isFullDayBlocked?: boolean;
    blockedHours?: string[];
  } | null,
  now = new Date()
): boolean {
  return getWalkInAvailability(slotConfig, todayBlockedSlots, now).available;
}

/**
 * Generates time slots dynamically from owner's slot config (openHour, closeHour, slotDurationMinutes).
 * Normalizes closeHour `0` -> `24` and supports overnight hours (`openHour > closeHour`).
 * Default `12` -> `24` produces 12 hourly slots: `12:00 PM` through `11:00 PM` (no `12:00 AM` start slot).
 */
export function buildSlotsFromConfig(
  openHour = 12,
  closeHour = 24,
  slotDurationMinutes = 60
): TimeSlotOption[] {
  const slots: TimeSlotOption[] = [];
  const duration = Math.max(30, Math.min(180, Math.round(slotDurationMinutes || 60)));
  const normalizedClose = normalizeCloseHour(closeHour);
  const effectiveClose =
    normalizedClose < openHour ? normalizedClose + 24 : normalizedClose;

  const startMin = Math.round(openHour * 60);
  const endMin = Math.round(effectiveClose * 60);

  if (endMin <= startMin) {
    return buildHourlyTimeSlots();
  }

  for (let current = startMin; current + duration <= endMin; current += duration) {
    const startLabel = formatHourFromMinutes(current);
    const endLabel = formatHourFromMinutes(current + duration);
    slots.push({
      value: startLabel,
      ar: startLabel,
      en: `${startLabel} – ${endLabel}`,
      rangeLabel: `${startLabel} – ${endLabel}`,
    });
  }

  return slots;
}

/**
 * Generates 1-hour time slots covering Carz's default daily operating hours:
 * 12:00 PM to 12:00 AM Midnight (12 hourly slots: 12:00 PM – 11:00 PM; no 12:00 AM start slot).
 */
export function buildHourlyTimeSlots(): TimeSlotOption[] {
  const slots: TimeSlotOption[] = [];

  // 12:00 PM (720 mins) -> 11:00 PM (1380 mins), representing 12:00 PM – 12:00 AM
  for (let startMins = 12 * 60; startMins + 60 <= 24 * 60; startMins += 60) {
    const startLabel = formatHourFromMinutes(startMins);
    const endLabel = formatHourFromMinutes(startMins + 60);
    slots.push({
      value: startLabel,
      ar: startLabel,
      en: `${startLabel} – ${endLabel}`,
      rangeLabel: `${startLabel} – ${endLabel}`,
    });
  }

  return slots;
}

export const CARZ_HOURLY_SLOTS: TimeSlotOption[] = buildHourlyTimeSlots();

/**
 * Converts a canonical slot label like "2:30 PM" or "12:30 AM" to 24-hour "HH:MM" (e.g. "14:30", "00:30").
 * Returns null if already non-matching (e.g. "Walk-in Now").
 */
export function slotTimeTo24Hour(slotTime: string): string | null {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(slotTime.trim());
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3].toUpperCase();
  if (period === 'PM' && hour !== 12) hour += 12;
  if (period === 'AM' && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/**
 * Checks whether a slot time string is blocked, matching either exact label (e.g. "12:30 PM")
 * or 24-hour format (e.g. "14:00").
 */
export function isSlotBlocked(slotValue: string, blockedHours: string[] = []): boolean {
  if (!blockedHours || blockedHours.length === 0) return false;
  if (blockedHours.includes(slotValue)) return true;
  const h24 = slotTimeTo24Hour(slotValue);
  if (h24 && blockedHours.includes(h24)) return true;
  return false;
}

/**
 * Retrieves an optional block reason for a slot time string (checking exact label and 24-hour key).
 */
export function getSlotBlockReason(
  slotValue: string,
  reasons: Record<string, string> = {}
): string {
  if (reasons[slotValue]) return reasons[slotValue];
  const h24 = slotTimeTo24Hour(slotValue);
  if (h24 && reasons[h24]) return reasons[h24];
  return '';
}

export const CANCEL_WINDOW_MS = 2 * 60 * 60 * 1000; // 2 hours

/**
 * Parses a booking's (slot_date "YYYY-MM-DD", slot_time "H:MM AM/PM") into a local Date.
 * Late-night AM slots (e.g. 12:30 AM) belong to the end of that operating day (+1 calendar day).
 */
export function parseBookingSlotStart(
  slotDate?: string,
  slotTime?: string
): Date | null {
  if (!slotDate || !slotTime || slotTime === 'Walk-in Now') return null;

  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(slotDate.trim());
  const timeMatch = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(slotTime.trim());
  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);

  let hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const period = timeMatch[3].toUpperCase();

  if (period === 'PM' && hour !== 12) hour += 12;
  if (period === 'AM' && hour === 12) hour = 0;

  // Operating day runs 12:30 PM -> 1:30 AM; early-morning AM slots occur after midnight
  const dayOffset = period === 'AM' && hour < 6 ? 1 : 0;

  return new Date(year, month, day + dayOffset, hour, minute, 0, 0);
}

/**
 * Guests may cancel a booking only while it is still 'waiting' AND at least
 * 2 hours before the scheduled slot time.
 */
export function getGuestCancellationState(
  status: string,
  slotDate?: string,
  slotTime?: string,
  nowMs = Date.now()
): { canCancel: boolean; reason: 'ok' | 'in_progress' | 'too_late' } {
  if (status !== 'waiting') {
    return { canCancel: false, reason: 'in_progress' };
  }

  const slotStart = parseBookingSlotStart(slotDate, slotTime);
  if (!slotStart) {
    return { canCancel: false, reason: 'too_late' };
  }

  if (slotStart.getTime() - nowMs >= CANCEL_WINDOW_MS) {
    return { canCancel: true, reason: 'ok' };
  }

  return { canCancel: false, reason: 'too_late' };
}

const IMMINENT_BEFORE_MS = 60 * 60 * 1000; // 60 minutes before slot
const IMMINENT_AFTER_MS = 30 * 60 * 1000; // 30 minutes after slot start

/**
 * Returns true if a non-cancelled booking is either:
 * 1. Actively washing / ready for pickup (or unpaid right after finishing), OR
 * 2. Waiting as a Walk-in Now, OR
 * 3. Scheduled within [now - 30 mins, now + 60 mins].
 */
export function isBookingImminentOrActive(
  booking: {
    status: string;
    slot_date?: string;
    slot_time?: string;
    paymentStatus?: string;
  },
  nowMs = Date.now()
): boolean {
  const status = booking.status;
  if (status === 'cancelled' || status === 'completed') return false;

  // Active wash or ready for pickup (awaiting payment/pickup)
  if (
    status === 'washing' ||
    status === 'in_progress' ||
    status === 'ready' ||
    status === 'ready_for_pickup'
  ) {
    return true;
  }

  // Upcoming / waiting booking
  if (status === 'waiting' || status === 'pending' || status === 'confirmed') {
    if (!booking.slot_time || booking.slot_time === WALK_IN_SLOT.value) {
      return true;
    }

    const slotStart = parseBookingSlotStart(booking.slot_date, booking.slot_time);
    if (!slotStart) return false;

    const diffMs = slotStart.getTime() - nowMs;
    return diffMs >= -IMMINENT_AFTER_MS && diffMs <= IMMINENT_BEFORE_MS;
  }

  return false;
}


