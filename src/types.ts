export type Role = 'owner' | 'cashier' | 'kitchen';
export interface Category { id: number; name: string; sort_order: number; active: boolean }
export interface MenuItem {
  id: number; category_id: number | null; name: string; name_en: string | null; description: string | null;
  price: number; image_url: string | null; has_spice_level: boolean; is_available: boolean; active: boolean; sort_order: number;
}
export interface OptionGroup { id: number; name: string; min_select: number; max_select: number; sort_order: number }
export interface Option { id: number; group_id: number; name: string; extra_price: number; active: boolean; sort_order: number }
export interface Menu {
  categories: Category[]; items: MenuItem[]; groups: OptionGroup[]; options: Option[];
  links: { menu_item_id: number; group_id: number }[];
}
export interface CartLine {
  key: string; menu_item_id: number; name: string; unit: number; qty: number;
  spice_level: number | null; option_ids: number[]; option_names: string[]; note: string;
}
export type OrderStatus = 'pending' | 'accepted' | 'cooking' | 'served' | 'cancelled';
export interface OptSnap { id: number; name: string; price: number }
export interface OrderItem {
  id: string; order_id: string; name_snapshot: string; unit_price: number; options_price: number;
  options_snapshot: OptSnap[]; spice_level: number | null; qty: number; line_total: number;
  status: 'active' | 'cancelled'; note: string | null;
}
export interface Order {
  id: string; session_id: string; table_id: number | null; order_no: number; source: 'qr' | 'staff';
  status: OrderStatus; note: string | null; created_at: string; order_items: OrderItem[];
  dining_tables?: { name: string } | null;
}
export interface Session {
  id: string; table_id: number | null; kind: 'dine_in' | 'takeaway'; guest_count: number | null;
  opened_at: string; orders: Order[];
}
export interface DiningTable { id: number; name: string; seats: number; qr_token: string; active: boolean; sort_order: number }
export interface ServiceRequest { id: number; table_id: number; type: 'call_staff' | 'request_bill' | 'water' | 'ice'; created_at: string }
export interface Settings {
  shop_name: string; address: string | null; phone: string | null; tax_id: string | null; promptpay_id: string | null;
  receipt_footer: string | null; service_charge_pct: number; vat_mode: 'none' | 'included' | 'excluded';
  require_order_accept: boolean; purge_grace_days: number;
}
export interface BillLine { name: string; qty: number; unit_price: number; options: OptSnap[]; spice: number | null; total: number }
export interface Bill {
  id: string; bill_no: string; table_name: string; kind: string; guest_count: number | null; items: BillLine[];
  subtotal: number; discount: number; service_charge: number; vat: number; total: number; payment_method: string;
  cash_amount: number; transfer_amount: number; cash_received: number | null; change_amount: number | null;
  status: 'paid' | 'void'; void_reason: string | null; paid_at: string; biz_date: string;
}
export interface TableStatus {
  table: string; shop: string; session_open: boolean; total: number;
  orders: { order_no: number; status: OrderStatus; created_at: string;
    items: { name: string; qty: number; spice: number | null; options: OptSnap[]; total: number; status: string }[] }[];
}
export interface Totals {
  net_sales: number; gross_sales: number; discount: number; service_charge: number; vat: number; bills: number;
  voids: number; items: number; guests: number; cash: number; transfer: number; dine_in: number;
  takeaway: number; qr_orders: number; avg_bill: number;
}
export type Period = 'day' | 'week' | 'month' | 'year';
export interface Dashboard {
  period: Period; start: string; end: string; current: Totals; previous: Totals; detail_available: boolean;
  series: { label: string; net_sales: number; bills: number }[];
  top_menus: { name: string; qty: number; sales: number }[];
  hours: { hour: number; bills: number; net_sales: number }[];
}
