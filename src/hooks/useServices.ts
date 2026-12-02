import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { DEFAULT_SERVICES, ensureServicesSeeded } from '../lib/seedServices';
import type { WashService } from '../types';

export function useServices() {
  const [services, setServices] = useState<WashService[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void ensureServicesSeeded();

    const servicesQuery = query(collection(db, 'services'), orderBy('sort_order', 'asc'));

    const unsubscribe = onSnapshot(
      servicesQuery,
      (snapshot) => {
        if (snapshot.empty) {
          void ensureServicesSeeded();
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
  }, []);

  const mainServices = services.filter((s) => s.category === 'main');
  const addonServices = services.filter((s) => s.category === 'addon');

  return { services, mainServices, addonServices, loading };
}
