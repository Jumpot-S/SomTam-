import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import generatePayload from 'promptpay-qr';
import { money } from '../lib/format';
import * as pos from '../services/pos';
import type { Session, Settings } from '../types';
import Qr from './Qr';
import Receipt from './Receipt';
import { Modal, State, useAction } from './ui';

/** รายการที่นับเงิน (ไม่รวมออเดอร์/รายการที่ยกเลิก) */
export function sessionLines(s: Session) {
  const lines = s.orders.filter((o) => o.status !== 'cancelled').flatMap((o) => o.order_items.filter((i) => i.status === 'active'));
  return { lines, total: lines.reduce((a, i) => a + Number(i.line_total), 0) };
}

const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
/** แสดงตัวอย่างยอดให้ตรงกับ checkout_session ในฐานข้อมูล (ยอดจริงคำนวณที่ฐานข้อมูล) */
export function preview(sub: number, discount: number, s: Settings) {
  const d = Math.min(Math.max(discount, 0), sub);
  const sc = round(((sub - d) * Number(s.service_charge_pct)) / 100);
  let total = round(sub - d + sc), vat = 0;
  if (s.vat_mode === 'excluded') { vat = round(total * 0.07); total = round(total + vat); }
  if (s.vat_mode === 'included') vat = round((total * 7) / 107);
  return { discount: d, sc, vat, total };
}

export default function Checkout({ session, title, onClose }: { session: Session; title: string; onClose: () => void }) {
  const settings = useQuery({ queryKey: ['settings'], queryFn: pos.getSettings });
  const [disc, setDisc] = useState('');
  const [pct, setPct] = useState(false);
  const [method, setMethod] = useState('cash');
  const [received, setReceived] = useState('');
  const [transfer, setTransfer] = useState('');
  const [billId, setBillId] = useState<string | null>(null);
  const bill = useQuery({ queryKey: ['bill', billId], queryFn: () => pos.getBill(billId!), enabled: !!billId });
  const [busy, run] = useAction();
  const s = settings.data;

  if (billId)
    return (
      <Modal title="ใบเสร็จ" onClose={onClose}>
        <State query={bill}>{bill.data && s && <Receipt bill={bill.data} shop={s} />}</State>
      </Modal>
    );

  const sub = sessionLines(session).total;
  const p = s && preview(sub, pct ? round((sub * (+disc || 0)) / 100) : +disc || 0, s);
  const tr = p ? (method === 'cash' ? 0 : method === 'mixed' ? Math.min(+transfer || 0, p.total) : p.total) : 0;
  const cash = p ? round(p.total - tr) : 0;
  const got = received === '' ? cash : +received;
  const pending = session.orders.some((o) => o.status === 'pending');
  const pay = () => run(async () => {
    const r = await pos.checkout({ session: session.id, discount: p!.discount, method, received: cash > 0 ? got : null, transfer: tr });
    setBillId(r.bill_id);
  });
  const Row = ({ k, v }: { k: string; v: number }) => <p className="flex justify-between"><span>{k}</span><span>{money(v)}</span></p>;

  return (
    <Modal title={`คิดเงิน — ${title}`} onClose={onClose}>
      <State query={settings}>
        {p && s && (
          <div className="space-y-3">
            <div>
              <Row k="รวม" v={sub} />
              {p.discount > 0 && <Row k="ส่วนลด" v={-p.discount} />}
              {p.sc > 0 && <Row k="ค่าบริการ" v={p.sc} />}
              {p.vat > 0 && <Row k="VAT 7%" v={p.vat} />}
              <p className="flex justify-between text-3xl font-bold text-chili"><span>สุทธิ</span><span>{money(p.total)}</span></p>
            </div>
            <div className="flex gap-2">
              <input className="input" type="number" inputMode="decimal" min={0} placeholder="ส่วนลด" value={disc} onChange={(e) => setDisc(e.target.value)} />
              <button className="btn w-20" onClick={() => setPct(!pct)}>{pct ? '%' : 'บาท'}</button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[['cash', 'เงินสด'], ['promptpay', 'พร้อมเพย์'], ['transfer', 'โอน'], ['mixed', 'ผสม']].map(([k, label]) => (
                <button key={k} className={`btn !px-1 ${method === k ? 'btn-on' : ''}`} onClick={() => setMethod(k)}>{label}</button>
              ))}
            </div>
            {method === 'mixed' && (
              <input className="input" type="number" inputMode="decimal" min={0} placeholder="ยอดโอน" value={transfer} onChange={(e) => setTransfer(e.target.value)} />
            )}
            {(method === 'promptpay' || (method === 'mixed' && tr > 0)) && (s.promptpay_id
              ? <div className="text-center"><Qr text={generatePayload(s.promptpay_id, { amount: tr })} label="QR พร้อมเพย์" /><b>พร้อมเพย์ {money(tr)} บาท</b></div>
              : <p className="text-center text-red-700">ยังไม่ได้ตั้งหมายเลขพร้อมเพย์ในหน้า “ตั้งค่า”</p>)}
            {cash > 0 && (
              <>
                <input className="input" type="number" inputMode="decimal" min={0} placeholder="รับเงินสด (ว่าง = พอดี)" value={received} onChange={(e) => setReceived(e.target.value)} />
                <div className="grid grid-cols-4 gap-2">
                  <button className="btn" onClick={() => setReceived('')}>พอดี</button>
                  {[100, 500, 1000].map((n) => <button key={n} className="btn" onClick={() => setReceived(String(n))}>{n}</button>)}
                </div>
                <p className={`flex justify-between text-2xl font-bold ${got < cash ? 'text-red-700' : 'text-papaya'}`}>
                  <span>{got < cash ? 'ยังขาด' : 'เงินทอน'}</span><span>{money(Math.abs(got - cash))}</span>
                </p>
              </>
            )}
            {pending && <p className="text-center text-red-700">ยังมีออเดอร์รอยืนยัน — รับหรือปฏิเสธก่อน</p>}
            <button className="btn btn-main w-full text-lg" disabled={busy || pending || sub === 0 || got < cash} onClick={pay}>
              {busy ? 'กำลังบันทึก…' : 'ยืนยันรับเงิน'}
            </button>
          </div>
        )}
      </State>
    </Modal>
  );
}
