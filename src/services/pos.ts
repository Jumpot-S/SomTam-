import { q, supabase } from '../lib/supabase';
import { toItems } from './customer';
import type { Bill, CartLine, DiningTable, Order, OrderStatus, ServiceRequest, Session, Settings } from '../types';

export const getSettings = () => q<Settings>(supabase.from('shop_settings').select('*').eq('id', 1).single());
export const getTables = () => q<DiningTable[]>(supabase.from('dining_tables').select('*').order('sort_order').order('id'));
export const getSessions = () =>
  q<Session[]>(supabase.from('table_sessions').select('*, orders(*, order_items(*))').eq('status', 'open').order('opened_at'));
export const getRequests = () =>
  q<ServiceRequest[]>(supabase.from('service_requests').select('*').eq('status', 'open').order('created_at'));
export const getKitchen = () =>
  q<Order[]>(supabase.from('orders').select('*, order_items(*), dining_tables(name)').in('status', ['accepted', 'cooking']).order('created_at'));

export const doneRequest = (id: number) => q(supabase.from('service_requests').update({ status: 'done' }).eq('id', id));
export const setOrderStatus = (id: string, status: OrderStatus) => q(supabase.from('orders').update({ status }).eq('id', id));
export const cancelItem = (id: string, note: string) =>
  q(supabase.from('order_items').update({ status: 'cancelled', note }).eq('id', id));
export async function rejectOrder(order: Order, reason: string) {
  await Promise.all(order.order_items.map((i) => cancelItem(i.id, [i.note, `ปฏิเสธ: ${reason}`].filter(Boolean).join(' | '))));
  await setOrderStatus(order.id, 'cancelled');
}
export const openTable = (id: number, guests: number) => q<string>(supabase.rpc('open_table', { p_table_id: id, p_guests: guests }));
export const cancelSession = (id: string) => q(supabase.rpc('cancel_session', { p_session_id: id }));
export const staffOrder = (tableId: number | null, cart: CartLine[], note: string, sessionId: string | null) =>
  q<{ order_no: number; session_id: string }>(
    supabase.rpc('staff_place_order', { p_table_id: tableId, p_items: toItems(cart), p_note: note || null, p_session_id: sessionId }));
export const checkout = (a: { session: string; discount: number; method: string; received: number | null; transfer: number }) =>
  q<{ bill_id: string }>(supabase.rpc('checkout_session', {
    p_session_id: a.session, p_discount: a.discount, p_method: a.method, p_cash_received: a.received, p_transfer_amount: a.transfer,
  }));
export const getBill = (id: string) => q<Bill>(supabase.from('bills').select('*').eq('id', id).single());
export const searchBills = (date: string) =>
  q<Bill[]>(supabase.from('bills').select('*').eq('biz_date', date).order('paid_at', { ascending: false }).limit(1000));
export const voidBill = (id: string, reason: string) => q(supabase.rpc('void_bill', { p_bill_id: id, p_reason: reason }));
