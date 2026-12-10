const TZ = 'Asia/Bangkok';
const num = new Intl.NumberFormat('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (n: number | null | undefined) => num.format(Number(n ?? 0));
export const dateTime = (s: string) =>
  new Intl.DateTimeFormat('th-TH', { timeZone: TZ, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(s));
export const dateTh = (iso: string, opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) =>
  new Intl.DateTimeFormat('th-TH', { timeZone: TZ, ...opts }).format(new Date(`${iso.slice(0, 10)}T12:00:00+07:00`));
/** วันที่ปัจจุบันตามเวลาไทย YYYY-MM-DD */
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
export function shift(iso: string, unit: 'day' | 'week' | 'month' | 'year', n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  if (unit === 'day') d.setUTCDate(d.getUTCDate() + n);
  if (unit === 'week') d.setUTCDate(d.getUTCDate() + 7 * n);
  if (unit === 'month') d.setUTCMonth(d.getUTCMonth() + n, 1);
  if (unit === 'year') d.setUTCFullYear(d.getUTCFullYear() + n, 0, 1);
  return d.toISOString().slice(0, 10);
}
export const minutesSince = (s: string) => Math.max(0, Math.floor((Date.now() - Date.parse(s)) / 60000));
export const spiceText = (n: number | null) => (n === null ? '' : n === 0 ? 'ไม่เผ็ด' : `พริก ${n} เม็ด`);
export const STATUS_TH = { pending: 'รอร้านยืนยัน', accepted: 'รับแล้ว', cooking: 'กำลังทำ', served: 'เสิร์ฟแล้ว', cancelled: 'ยกเลิก' };
export const REQUEST_TH = { call_staff: 'เรียกพนักงาน', request_bill: 'ขอเช็คบิล', water: 'ขอน้ำ', ice: 'ขอน้ำแข็ง' };
