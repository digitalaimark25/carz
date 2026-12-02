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
} as const;

export interface TimeSlotOption {
  value: string;
  ar: string;
  en: string;
  isWalkIn?: boolean;
}

/**
 * Generates horizontal time slot pills:
 * Highlighted "Walk-in Now" at the start + 30-min intervals from 12:30 PM to 1:00 AM.
 */
export function buildCarzTimeSlots(): TimeSlotOption[] {
  const slots: TimeSlotOption[] = [
    {
      value: 'Walk-in Now',
      ar: 'دلوقتي',
      en: 'Walk-in Now',
      isWalkIn: true,
    },
  ];

  // Start at 12:30 PM (750 mins) and step every 30 mins until 1:00 AM next day (1500 mins)
  for (let mins = 12 * 60 + 30; mins <= 25 * 60; mins += 30) {
    const normalized = mins % (24 * 60);
    const hour24 = Math.floor(normalized / 60);
    const minute = normalized % 60;
    const period = hour24 >= 12 ? 'PM' : 'AM';
    const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
    const label = `${hour12}:${minute === 0 ? '00' : '30'} ${period}`;
    slots.push({
      value: label,
      ar: label,
      en: period === 'PM' ? 'Today' : 'Late Night',
    });
  }

  return slots;
}

export const CARZ_TIME_SLOTS: TimeSlotOption[] = buildCarzTimeSlots();
