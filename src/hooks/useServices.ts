import { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { DEFAULT_SERVICES, ensureServicesSeeded } from '../lib/seedServices';
import type { ServiceCategory, WashService } from '../types';

export interface SaveServiceInput {
  name_ar: string;
  name_en: string;
  category: ServiceCategory;
  price_egp: number;
  duration_mins: number;
  sort_order?: number;
}

export async function createWashService(input: SaveServiceInput): Promise<void> {
  await addDoc(collection(db, 'services'), {
    name_ar: input.name_ar.trim(),
    name_en: input.name_en.trim(),
    category: input.category,
    price_egp: Number(input.price_egp),
    price: Number(input.price_egp),
    duration_mins: Number(input.duration_mins),
    sort_order: input.sort_order ?? (input.category === 'main' ? 50 : 90),
    active: true,
  });
}

export async function updateWashService(
  serviceId: string,
  input: SaveServiceInput
): Promise<void> {
  await updateDoc(doc(db, 'services', serviceId), {
    name_ar: input.name_ar.trim(),
    name_en: input.name_en.trim(),
    category: input.category,
    price_egp: Number(input.price_egp),
    price: Number(input.price_egp),
    duration_mins: Number(input.duration_mins),
  });
}

export async function toggleWashServiceActive(
  serviceId: string,
  active: boolean
): Promise<void> {
  await updateDoc(doc(db, 'services', serviceId), {
    active,
  });
}

export function useServices(options?: { readOnly?: boolean }) {
  const readOnly = Boolean(options?.readOnly);
  const [services, setServices] = useState<WashService[]>(readOnly ? DEFAULT_SERVICES : []);
  const [loading, setLoading] = useState(!readOnly);

  useEffect(() => {
    if (!readOnly) {
      void ensureServicesSeeded();
    }

    const servicesQuery = query(collection(db, 'services'), orderBy('sort_order', 'asc'));

    const unsubscribe = onSnapshot(
      servicesQuery,
      (snapshot) => {
        if (snapshot.empty) {
          if (!readOnly) {
            void ensureServicesSeeded();
          }
          setServices(DEFAULT_SERVICES);
        } else {
          const items: WashService[] = snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name_ar: String(data.name_ar ?? ''),
              name_en: String(data.name_en ?? ''),
              category: data.category === 'addon' ? 'addon' : 'main',
              price_egp: Number(data.price_egp ?? data.price ?? 0),
              duration_mins: Number(data.duration_mins ?? 0),
              sort_order: Number(data.sort_order ?? 99),
              active: data.active !== false,
            };
          });
          setServices(items);
        }
        setLoading(false);
      },
      (err) => {
        console.warn('[Carz] Services snapshot fallback:', err);
        setServices(DEFAULT_SERVICES);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [readOnly]);

  const mainServices = useMemo(
    () => services.filter((s) => s.category === 'main'),
    [services]
  );
  const addonServices = useMemo(
    () => services.filter((s) => s.category === 'addon'),
    [services]
  );
  const activeMainServices = useMemo(
    () => mainServices.filter((s) => s.active !== false),
    [mainServices]
  );
  const activeAddonServices = useMemo(
    () => addonServices.filter((s) => s.active !== false),
    [addonServices]
  );

  return {
    services,
    mainServices,
    addonServices,
    activeMainServices,
    activeAddonServices,
    loading,
  };
}
