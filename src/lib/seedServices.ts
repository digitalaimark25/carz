import { collection, doc, getDocs, limit, query, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import type { WashService } from '../types';

export const DEFAULT_SERVICES: WashService[] = [
  {
    id: 'full-wash',
    name_ar: 'غسيل بره وجوه',
    name_en: 'Full Wash (In & Out)',
    category: 'main',
    price_egp: 200,
    duration_mins: 35,
    sort_order: 1,
    active: true,
  },
  {
    id: 'exterior-only',
    name_ar: 'غسيل بره بس',
    name_en: 'Exterior Only',
    category: 'main',
    price_egp: 120,
    duration_mins: 20,
    sort_order: 2,
    active: true,
  },
  {
    id: 'interior-only',
    name_ar: 'تنضيف جوه بس',
    name_en: 'Interior Only',
    category: 'main',
    price_egp: 120,
    duration_mins: 25,
    sort_order: 3,
    active: true,
  },
  {
    id: 'body-wax',
    name_ar: 'واكس وتلميع',
    name_en: 'Body Wax',
    category: 'addon',
    price_egp: 100,
    duration_mins: 15,
    sort_order: 4,
    active: true,
  },
  {
    id: 'trunk-clean',
    name_ar: 'تنضيف شنطة',
    name_en: 'Trunk Clean',
    category: 'addon',
    price_egp: 50,
    duration_mins: 10,
    sort_order: 5,
    active: true,
  },
  {
    id: 'engine-bay',
    name_ar: 'غسيل موتور',
    name_en: 'Engine Bay',
    category: 'addon',
    price_egp: 100,
    duration_mins: 15,
    sort_order: 6,
    active: true,
  },
];

let seedInFlight: Promise<boolean> | null = null;
let seededSuccessfully = false;

/**
 * Checks if the Firestore `services` collection is empty and seeds the 6 default
 * Carz wash services automatically with `price_egp`. Safe against StrictMode double-invocations.
 */
export async function ensureServicesSeeded(): Promise<boolean> {
  if (seededSuccessfully) return true;
  if (seedInFlight) return seedInFlight;

  seedInFlight = (async () => {
    try {
      const servicesRef = collection(db, 'services');
      const existing = await getDocs(query(servicesRef, limit(1)));

      if (!existing.empty) {
        seededSuccessfully = true;
        return true;
      }

      const batch = writeBatch(db);
      for (const item of DEFAULT_SERVICES) {
        const { id, ...payload } = item;
        batch.set(doc(servicesRef, id), {
          ...payload,
          price: payload.price_egp,
        });
      }

      await batch.commit();
      seededSuccessfully = true;
      return true;
    } catch (error) {
      console.warn('[Carz] Deferred services seed check:', error);
      return false;
    } finally {
      seedInFlight = null;
    }
  })();

  return seedInFlight;
}
