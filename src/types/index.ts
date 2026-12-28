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
  active: boolean;
}

export type DiscountType = 'percent' | 'fixed';

export interface Discount {
  id: string;
  code: string;
  type: DiscountType;
  value: number;
  active: boolean;
  created_at?: Timestamp | null;
}

export type UserRole =
  | 'customer'
  | 'staff'
  | 'cafe_staff'
  | 'sub_owner'
  | 'admin'
  | 'owner';

export type StaffSubRole = 'manager' | 'receptionist' | 'washing_staff';

export type PayrollStaffTag = StaffSubRole | 'cafe_staff';

export interface SubOwnerPermissions {
  viewTotalSummary: boolean;
  viewWashReports: boolean;
  viewCafeReports: boolean;
  viewTransactionLog: boolean;
  viewPayrollSummary: boolean;
  viewInventoryValue: boolean;
}

export interface UserProfile {
  uid: string;
  full_name: string;
  phone: string;
  car_info: string;
  stamps: number;
  free_washes: number;
  role: UserRole;
  staffSubRole?: StaffSubRole | null;
  subOwnerPermissions?: SubOwnerPermissions | null;
  created_at?: Timestamp | null;
}

export type BookingStatus = 'waiting' | 'washing' | 'ready' | 'completed' | 'cancelled';

export type BookingSource = 'online_booking' | 'walk_in' | 'service_center';

export type PaymentMethod = 'cash' | 'instapay' | 'vodafone_cash';

export type PaymentStatus =
  | 'unpaid'
  | 'cash_pending'
  | 'pending_verification'
  | 'paid'
  | 'rejected';

export interface BookingAddonSnapshot {
  id: string;
  name_ar: string;
  name_en: string;
  price_egp: number;
  duration_mins: number;
}

export interface StaffActor {
  id: string;
  name: string;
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
  discount_code?: string | null;
  discount_amount?: number;
  slot_date?: string;
  slot_time: string;
  source: BookingSource;
  used_free_wash: boolean;
  status: BookingStatus;
  paymentMethod?: PaymentMethod | null;
  paymentStatus?: PaymentStatus;
  paymentScreenshot?: string | null;
  paymentSubmittedAt?: Timestamp | null;
  paymentConfirmedAt?: Timestamp | null;
  assignedStaffId?: string | null;
  assignedStaffName?: string | null;
  rating?: number | null;
  reviewComment?: string | null;
  ratingSubmitted?: boolean;
  ratingDismissed?: boolean;
  ratingDismissedAt?: Timestamp | null;
  ratedAt?: Timestamp | null;
  specialRequest?: string | null;
  created_at?: Timestamp | null;
  updated_at?: Timestamp | null;
}

export interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  unit: string;
  minThreshold: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type EquipmentMaintenanceStatus = 'overdue' | 'due_soon' | 'scheduled';

export interface EquipmentMaintenanceItem {
  id: string;
  equipmentName: string;
  serviceType: string;
  serviceDate: string; // YYYY-MM-DD
  nextServiceDate: string; // YYYY-MM-DD
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type PayrollEntryType = 'advance' | 'deduction';

export interface PayrollEntry {
  id: string;
  type: PayrollEntryType;
  amount: number;
  note: string;
  date: string; // YYYY-MM-DD
  createdAtMs: number;
}

export interface PayrollArchiveSummary {
  id: string;
  settledAt: string; // YYYY-MM-DD
  baseSalary: number;
  totalDeductions: number;
  netPaid: number;
  entriesCount: number;
}

export interface PayrollRecord {
  id: string;
  staffId: string;
  name: string;
  phone: string;
  baseSalary: number;
  staffSubRole: PayrollStaffTag;
  entries: PayrollEntry[];
  archives: PayrollArchiveSummary[];
  isOfflineWorker: boolean;
  updatedAt?: Timestamp | null;
}

export type CafeCategory = 'hot_drinks' | 'cold_drinks' | 'snacks';

export interface CafeMenuItem {
  id: string;
  name: string;
  price: number;
  category: CafeCategory;
  badgeText: string;
  available: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type CafeOrderSource = 'app' | 'pos';

export type CafeAppPaymentOption = 'cash_lounge' | 'add_to_wash_bill';

export type CafeOrderStatus = 'pending' | 'preparing' | 'delivered';

export interface CafeOrderItem {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface CafeOrder {
  id: string;
  orderNumber: string;
  orderSource: CafeOrderSource;
  bookingId?: string | null;
  customerId?: string | null;
  customerName: string;
  customerPhone?: string;
  carInfo?: string;
  items: CafeOrderItem[];
  notes: string;
  totalAmount: number;
  paymentOption?: CafeAppPaymentOption | null;
  paymentMethod?: PaymentMethod | null;
  status: CafeOrderStatus;
  assignedStaffId?: string | null;
  assignedStaffName?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface WashBay {
  id: string;
  name: string;
  active: boolean;
}

export interface SlotConfig {
  bays: WashBay[];
  openHour: number; // e.g. 12.5 for 12:30 PM, 10 for 10:00 AM
  closeHour: number; // e.g. 25.5 for 1:30 AM next day, 22 for 10:00 PM
  slotDurationMinutes: number; // default 60
  updatedAt?: Timestamp | null;
}

export interface BlockedDaySlots {
  date: string; // YYYY-MM-DD
  isFullDayBlocked: boolean;
  blockedHours: string[]; // canonical slot strings (e.g. '12:30 PM' or '14:00')
  reasons: Record<string, string>;
  updatedAt?: Timestamp | null;
}

export interface BilingualMessage {
  ar: string;
  en: string;
}
