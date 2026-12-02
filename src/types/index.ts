import type { Timestamp } from 'firebase/firestore';

export type ServiceCategory = 'main' | 'addon';

export interface WashService {
  id: string;
  name_ar: string;
  name_en: string;
  category: ServiceCategory;
  price_egp: number;
  duration_mins: number;
  sort_order: number;
}

export type UserRole = 'customer' | 'staff' | 'admin';

export interface UserProfile {
  uid: string;
  full_name: string;
  phone: string;
  car_info: string;
  stamps: number;
  free_washes: number;
  role: UserRole;
  created_at?: Timestamp | null;
}

export type BookingStatus = 'waiting' | 'washing' | 'ready' | 'completed' | 'cancelled';

export interface BookingAddonSnapshot {
  id: string;
  name_ar: string;
  name_en: string;
  price_egp: number;
  duration_mins: number;
}

export interface Booking {
  id: string;
  ticket_code: string;
  user_id: string | null;
  customer_name: string;
  customer_phone: string;
  car_info: string;
  service_name_ar: string;
  service_name_en: string;
  addons: BookingAddonSnapshot[];
  total_price: number;
  slot_date?: string;
  slot_time: string;
  used_free_wash: boolean;
  status: BookingStatus;
  created_at?: Timestamp | null;
  updated_at?: Timestamp | null;
}

export interface BilingualMessage {
  ar: string;
  en: string;
}
