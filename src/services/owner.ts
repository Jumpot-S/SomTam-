import { q, supabase } from '../lib/supabase';
import { shift } from '../lib/format';
import type { Bill, Dashboard, Period, Role, Settings } from '../types';

export const getDashboard = (period: Period, anchor: string) =>
  q<Dashboard>(supabase.rpc('get_dashboard', { p_period: period, p_anchor: anchor }));
export const getMonthly = () => q<Record<string, any>[]>(supabase.from('monthly_summary').select('*').order('month', { ascending: false }));
export const getPurgeLog = () => q<Record<string, any>[]>(supabase.from('purge_log').select('*').order('run_at', { ascending: false }));
export const closeMonth = (month: string) => q(supabase.rpc('close_month', { p_month: month }));

/** บิลทั้งเดือน (ดึงทีละ 1000 แถว ตามเพดานของ Supabase) */
export async function monthBills(month: string) {
  const out: Bill[] = [];
  for (let from = 0; ; from += 1000) {
    const rows = await q<Bill[]>(supabase.from('bills').select('*')
      .gte('biz_date', month).lt('biz_date', shift(month, 'month', 1)).order('paid_at').order('id').range(from, from + 999));
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}

export const saveSettings = (s: Partial<Settings>) =>
  q(supabase.from('shop_settings').update({ ...s, updated_at: new Date().toISOString() }).eq('id', 1));
export const save = (table: string, row: Record<string, unknown>) => {
  const { id, ...rest } = row;
  return q(id ? supabase.from(table).update(rest).eq('id', id as number) : supabase.from(table).insert(rest));
};
export const remove = (table: string, id: number) => q(supabase.from(table).delete().eq('id', id));
export async function setItemGroups(itemId: number, groupIds: number[]) {
  await q(supabase.from('menu_item_option_groups').delete().eq('menu_item_id', itemId));
  if (groupIds.length)
    await q(supabase.from('menu_item_option_groups').insert(groupIds.map((group_id) => ({ menu_item_id: itemId, group_id }))));
}

export interface Staff { user_id: string; display_name: string; role: Role; active: boolean }
export const getStaff = () => q<Staff[]>(supabase.from('staff_profiles').select('*').order('created_at'));
async function staffAdmin<T = { ok: true }>(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('staff-admin', { body });
  if (!error) return data as T;
  const res = (error as { context?: unknown }).context;
  // เรียกไม่ถึง หรือ 404 ที่ไม่ใช่คำตอบของฟังก์ชันเรา = ยังไม่ได้ติดตั้งฟังก์ชัน
  const reason = res instanceof Response ? (await res.json().catch(() => ({}))).error : undefined;
  if (!reason && (!(res instanceof Response) || res.status === 404)) throw new Error('FUNCTION_MISSING');
  throw new Error(reason ?? error.message);
}
export const getLogins = () => staffAdmin<{ logins: Record<string, string> }>({ action: 'list' }).then((r) => r.logins);
export const addStaff = (username: string, password: string, name: string, role: Role) =>
  staffAdmin({ action: 'create', username, password, name, role });
export const setStaffPassword = (user_id: string, password: string) => staffAdmin({ action: 'password', user_id, password });
export const deleteStaff = (user_id: string) => staffAdmin({ action: 'delete', user_id });
export const updateStaff = (id: string, patch: Partial<Staff>) => q(supabase.from('staff_profiles').update(patch).eq('user_id', id));

/** ย่อรูปให้ไม่เกิน ~150KB แล้วอัปโหลดเข้า bucket "menu" */
export async function uploadImage(file: File) {
  const img = await createImageBitmap(file);
  let size = 900, quality = 0.82, blob: Blob;
  do {
    const k = Math.min(1, size / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
    blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('IMAGE'))), 'image/jpeg', quality));
    size *= 0.85; quality -= 0.04;
  } while (blob.size > 150_000 && size > 300);
  const path = `${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from('menu').upload(path, blob, { contentType: 'image/jpeg' });
  if (error) throw new Error(error.message);
  return supabase.storage.from('menu').getPublicUrl(path).data.publicUrl;
}

export const insert = <T,>(table: string, row: Record<string, unknown>) => q<T>(supabase.from(table).insert(row).select().single());
