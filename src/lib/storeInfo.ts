export const CARZ_STORE = {
  brandEn: 'Carz',
  brandAr: 'كارز',
  locationShortAr: 'مصر الجديدة • الميريلاند',
  locationShortEn: 'Heliopolis • Merryland',
  addressAr: '34 شارع الحجاز، مصر الجديدة (بجوار الميريلاند)، القاهرة',
  addressEn: '34 El Hegaz St, Heliopolis (near Merryland), Cairo',
  hoursAr: 'شغالين كل يوم 12:30 PM – 1:30 AM',
  hoursEn: 'Open Daily 12:30 PM – 1:30 AM',
  hoursCompact: '12:30 PM – 1:30 AM',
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
 * Returns Today + 2 days upfront (3 bookable days total).
 */
export function buildBookingDays(baseDate = new Date()): BookingDayOption[] {
  const days: BookingDayOption[] = [];

  for (let offset = 0; offset <= CARZ_STORE.bookingDaysAhead; offset += 1) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offset);
    const dateKey = getLocalDateKey(d);
    const shortDate = formatShortDate(d);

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
      const weekdayEn = d.toLocaleDateString('en-US', { weekday: 'short' });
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
 * Formats a stored `YYYY-MM-DD` dateKey into a compact bilingual day label for tickets.
 */
export function formatSlotDateBadge(dateKey?: string): string | null {
  if (!dateKey) return null;
  const today = new Date();
  const todayKey = getLocalDateKey(today);
  if (dateKey === todayKey) return 'النهاردة';

  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (dateKey === getLocalDateKey(tomorrow)) return 'بكرة';

  const dayAfter = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 2);
  if (dateKey === getLocalDateKey(dayAfter)) return 'بعد بكرة';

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

/**
 * Generates time slots dynamically from owner's slot config (openHour, closeHour, slotDurationMinutes).
 * Falls back to Carz's default 12:30 PM – 1:30 AM hourly slots.
 */
export function buildSlotsFromConfig(
  openHour = 12.5,
  closeHour = 25.5,
  slotDurationMinutes = 60
): TimeSlotOption[] {
  const slots: TimeSlotOption[] = [];
  const duration = Math.max(30, Math.min(180, Math.round(slotDurationMinutes || 60)));
  const startMin = Math.round(openHour * 60);
  const endMin = Math.round(closeHour * 60);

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
 * 12:30 PM to 1:30 AM (13 hourly slots).
 */
export function buildHourlyTimeSlots(): TimeSlotOption[] {
  const slots: TimeSlotOption[] = [];

  // 12:30 PM (750 mins) -> 12:30 AM (1470 mins), step 60 mins (1 hour per slot)
  for (let startMins = 12 * 60 + 30; startMins <= 24 * 60 + 30; startMins += 60) {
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


