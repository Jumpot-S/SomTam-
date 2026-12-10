import { monthBills } from '../services/owner';
import { dateTime, spiceText } from './format';

export async function xlsx(file: string, sheets: Record<string, Record<string, unknown>[]>) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  Object.entries(sheets).forEach(([name, rows]) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name));
  XLSX.writeFile(wb, file);
}

export function csv(file: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  // กัน formula injection เมื่อเปิดใน Excel
  const cell = (v: unknown) => `"${String(v ?? '').replace(/^[=+@]/, "'$&").replace(/"/g, '""')}"`;
  const body = [keys, ...rows.map((r) => keys.map((k) => r[k]))].map((r) => r.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['﻿' + body], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: file }).click();
  URL.revokeObjectURL(url);
}

export async function exportMonth(month: string) {
  const bills = await monthBills(month);
  await xlsx(`bills-${month.slice(0, 7)}.xlsx`, {
    บิล: bills.map((b) => ({
      เลขที่: b.bill_no, เวลา: dateTime(b.paid_at), โต๊ะ: b.table_name, ลูกค้า: b.guest_count, รวม: +b.subtotal, ส่วนลด: +b.discount,
      ค่าบริการ: +b.service_charge, VAT: +b.vat, สุทธิ: +b.total, วิธีชำระ: b.payment_method, เงินสด: +b.cash_amount,
      โอน: +b.transfer_amount, สถานะ: b.status, เหตุผลยกเลิก: b.void_reason,
    })),
    รายการ: bills.flatMap((b) => b.items.map((i) => ({
      เลขที่: b.bill_no, สถานะ: b.status, เมนู: i.name, เผ็ด: spiceText(i.spice), ตัวเลือก: i.options.map((o) => o.name).join(', '),
      จำนวน: i.qty, ราคาต่อหน่วย: +i.unit_price, รวม: +i.total,
    }))),
  });
}
