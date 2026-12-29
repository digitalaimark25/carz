export interface PackageHighlight {
  ar: string[];
  en: string[];
}

export const WELCOME_CONFIG = {
  brandNameAr: 'كارز',
  brandNameEn: 'Carz',
  taglineAr: 'غسيل وتلميع السيارات • استراحة وكافيه',
  taglineEn: 'Car Wash & Lounge Cafe',
  areaAr: 'مصر الجديدة • البستان (بجوار الميريلاند)',
  areaEn: 'Heliopolis • El-Bostan (near Merryland)',
  addressAr: '34 شارع الحجاز، البستان، مصر الجديدة، القاهرة',
  addressEn: '34 El Hegaz St, El-Bostan, Heliopolis, Cairo Governorate 4460270',
  hoursAr: 'يومياً من ١٢ ظهراً حتى ١٢ منتصف الليل',
  hoursEn: 'Daily 12:00 PM – 12:00 AM',
  hoursCompact: '12:00 PM – 12:00 AM',
  openHour: 12,
  closeHour: 24,
  mapsUrl: 'https://maps.app.goo.gl/qa8C8KgqKGZtg1x39',
  whatsappUrl: 'https://api.whatsapp.com/send?phone=201040015114',
  phoneDisplay: '010 40015114',
  phoneHref: 'tel:01040015114',
  socials: {
    instagram: 'https://www.instagram.com/__.carz._/',
    facebook: 'https://www.facebook.com/car.zcommunity',
    tiktok: 'https://tiktok.com/@carz.community',
  },
  images: {
    heroImage: '/welcome/hero.jpg',
    loungeImage: '/welcome/lounge.jpg',
  },
  packageHighlights: {
    'full-wash': {
      ar: [
        'غسيل خارجي بالفوم وتنشيف مايكروفايبر',
        'تنظيف داخلي كامل بالمكنسة وتلميع التابلوه',
        'تنظيف الزجاج والكاوتش بلمسة احترافية',
      ],
      en: [
        'Foam exterior wash & microfiber dry',
        'Full vacuum & dashboard conditioning',
        'Crystal glass & tire dressing finish',
      ],
    },
    'exterior-only': {
      ar: [
        'غسيل فوم عميق يزيل الأتربة والشوائب',
        'تنظيف الجنوط والكاوتش بدقة',
        'تنشيف سريع وآمن على الدهان',
      ],
      en: [
        'Deep foam wash removing dust & grime',
        'Wheel rims & tire detailing',
        'Safe scratch-free microfiber dry',
      ],
    },
    'interior-only': {
      ar: [
        'كنس وتنظيف كامل للكراسي والأرضيات',
        'تلميع التابلوه والأبواب الداخلية',
        'تعطير المقصورة وتنظيف الزجاج الداخلي',
      ],
      en: [
        'Full cabin vacuum & floor mat cleaning',
        'Dashboard & door panel detailing',
        'Interior glass polish & fresh scent',
      ],
    },
  } as Record<string, PackageHighlight>,
  defaultPackageHighlights: {
    ar: ['خامات غسيل أصلية وآمنة على الدهان', 'متابعة لحظية من الموبايل بدون انتظار'],
    en: ['Paint-safe premium detailing products', 'Live mobile tracking with zero waiting'],
  } as PackageHighlight,
} as const;
