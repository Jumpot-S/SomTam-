const MAP: Record<string, string> = {
  INVALID_TABLE: 'QR นี้ใช้ไม่ได้ กรุณาเรียกพนักงาน',
  ITEM_UNAVAILABLE: 'ขออภัย เมนูนี้หมดแล้ว',
  TOO_FAST: 'สั่งถี่เกินไป รอสักครู่แล้วลองใหม่',
  TOO_MANY_ITEMS: 'สั่งได้ไม่เกิน 30 รายการต่อครั้ง',
  HAS_PENDING_ORDERS: 'ยังมีออเดอร์รอยืนยัน',
  CASH_NOT_ENOUGH: 'รับเงินไม่พอ',
  SESSION_NOT_OPEN: 'โต๊ะนี้ปิดบิลแล้ว',
  FORBIDDEN: 'ไม่มีสิทธิ์ใช้งาน',
  MONTH_CLOSED: 'เดือนนี้ปิดยอดแล้ว แก้ไขไม่ได้',
  MONTH_NOT_FINISHED: 'เดือนนี้ยังไม่จบ (หรือยังอยู่ในช่วงผ่อนผัน)',
  EARLIER_MONTH_OPEN: 'ต้องปิดยอดเดือนก่อนหน้านี้ก่อน',
  EMPTY_ORDER: 'ยังไม่ได้เลือกรายการ',
  EMPTY_BILL: 'บิลนี้ไม่มีรายการให้คิดเงิน',
  BAD_QTY: 'จำนวนไม่ถูกต้อง (1-50)',
  BAD_METHOD: 'วิธีชำระเงินไม่ถูกต้อง',
  BAD_TYPE: 'คำขอไม่ถูกต้อง',
  BAD_PERIOD: 'ช่วงเวลาไม่ถูกต้อง',
  BILL_NOT_FOUND: 'ไม่พบบิล หรือบิลถูกยกเลิกแล้ว',
  USER_NOT_FOUND: 'ไม่พบอีเมลนี้ ต้องสร้างบัญชีใน Supabase Authentication ก่อน',
  REASON_REQUIRED: 'กรุณาระบุเหตุผล',
  HAS_ITEMS: 'โต๊ะนี้ยังมีรายการอาหาร ยกเลิกรายการก่อน',
  OWNER_ONLY: 'รายการที่เสิร์ฟแล้ว ให้เจ้าของร้านยกเลิก',
  DUPLICATE: 'ข้อมูลซ้ำกับที่มีอยู่แล้ว',
  'Invalid login credentials': 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
  'permission denied': 'ฐานข้อมูลยังไม่ได้ให้สิทธิ์ ให้รัน supabase/migrations/003_grants.sql',
  USERNAME_TAKEN: 'ชื่อผู้ใช้นี้มีแล้ว',
  BAD_USERNAME: 'ชื่อผู้ใช้ต้องเป็น a-z 0-9 . _ - ยาว 3-30 ตัว',
  WEAK_PASSWORD: 'รหัสผ่านต้องยาว 6 ตัวขึ้นไป',
  CANNOT_DELETE_SELF: 'ลบบัญชีตัวเองไม่ได้',
  BAD_INPUT: 'กรอกข้อมูลไม่ครบ',
  FUNCTION_MISSING: 'เรียกฟังก์ชัน staff-admin ไม่ได้ ตรวจสอบว่าติดตั้งใน Supabase แล้ว (ดู README)',
  'Failed to fetch': 'เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ต',
};
export function thaiError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  const key = Object.keys(MAP).find((k) => msg.includes(k));
  if (!key) console.error(e);
  return key ? MAP[key] : 'เกิดข้อผิดพลาด กรุณาลองใหม่';
}
