import { q, supabase } from '../lib/supabase';
import type { CartLine, ServiceRequest, TableStatus } from '../types';

export const toItems = (cart: CartLine[]) =>
  cart.map(({ menu_item_id, qty, spice_level, option_ids, note }) => ({ menu_item_id, qty, spice_level, option_ids, note }));

export const getTableStatus = (token: string) => q<TableStatus>(supabase.rpc('get_table_status', { p_token: token }));
export const placeOrder = (token: string, cart: CartLine[], note: string) =>
  q<{ order_no: number }>(supabase.rpc('place_order', { p_token: token, p_items: toItems(cart), p_note: note || null }));
export const callStaff = (token: string, type: ServiceRequest['type']) =>
  q<void>(supabase.rpc('call_staff', { p_token: token, p_type: type }));
