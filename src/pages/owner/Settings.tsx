import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { State, useAction } from '../../components/ui';
import { saveSettings } from '../../services/owner';
import { getSettings } from '../../services/pos';
import type { Settings } from '../../types';

export default function SettingsPage() {
  const query = useQuery({ queryKey: ['settings'], queryFn: getSettings, staleTime: Infinity, refetchOnWindowFocus: false });
  return <State query={query}>{query.data && <Form initial={query.data} />}</State>;
}

function Form({ initial }: { initial: Settings }) {
  const qc = useQueryClient();
  const [s, set] = useState(initial);
  const [busy, run] = useAction();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => { await saveSettings(s); await qc.invalidateQueries({ queryKey: ['settings'] }); }, 'บันทึกแล้ว');
  };
  const text = (k: keyof Settings, label: string, extra: object = {}) => (
    <label className="label">{label}<input className="input" value={String(s[k] ?? '')} onChange={(e) => set({ ...s, [k]: e.target.value })} {...extra} /></label>
  );
  return (
    <form onSubmit={submit} className="card mx-auto max-w-xl space-y-3">
      {text('shop_name', 'ชื่อร้าน', { required: true })}
      {text('address', 'ที่อยู่')}
      {text('phone', 'เบอร์โทร', { type: 'tel' })}
      {text('tax_id', 'เลขประจำตัวผู้เสียภาษี')}
      {text('promptpay_id', 'พร้อมเพย์ (เบอร์มือถือ / เลขบัตรประชาชน / e-Wallet)', { inputMode: 'numeric' })}
      {text('receipt_footer', 'ข้อความท้ายใบเสร็จ')}
      {text('service_charge_pct', 'ค่าบริการ (%)', { type: 'number', min: 0, max: 100, step: 'any', required: true })}
      <label className="label">VAT
        <select className="input" value={s.vat_mode} onChange={(e) => set({ ...s, vat_mode: e.target.value as Settings['vat_mode'] })}>
          <option value="none">ไม่คิด VAT</option><option value="included">ราคารวม VAT แล้ว</option><option value="excluded">บวก VAT 7% เพิ่ม</option>
        </select>
      </label>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-6" checked={s.require_order_accept} onChange={(e) => set({ ...s, require_order_accept: e.target.checked })} />
        ออเดอร์จาก QR ต้องให้แคชเชียร์กดรับก่อนเข้าครัว
      </label>
      {text('purge_grace_days', 'จำนวนวันผ่อนผันก่อนลบรายละเอียดเดือนเก่า (0–15)', { type: 'number', min: 0, max: 15, required: true })}
      <p className="text-sm text-stone-500">เช่น ตั้ง 3 = ระบบปิดยอดเดือนก่อนในวันที่ 4 ระหว่างนั้นยังแก้/ยกเลิกบิลได้</p>
      <button className="btn btn-main w-full" disabled={busy}>บันทึก</button>
    </form>
  );
}
