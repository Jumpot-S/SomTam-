import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Receipt from '../components/Receipt';
import { Modal, State, useAction } from '../components/ui';
import { dateTime, money, today } from '../lib/format';
import type { Me } from '../services/auth';
import * as pos from '../services/pos';
import type { Bill } from '../types';
import { promptDialog } from '../components/Dialog';

export default function Bills() {
  const me = useOutletContext<Me>();
  const qc = useQueryClient();
  const [date, setDate] = useState(today);
  const [text, setText] = useState('');
  const [open, setOpen] = useState<Bill | null>(null);
  const bills = useQuery({ queryKey: ['bills', date], queryFn: () => pos.searchBills(date) });
  const settings = useQuery({ queryKey: ['settings'], queryFn: pos.getSettings });
  const [busy, run] = useAction();
  const rows = bills.data?.filter((b) => `${b.bill_no} ${b.table_name} ${b.total}`.toLowerCase().includes(text.toLowerCase()));
  const voidIt = async (b: Bill) => {
    const why = await promptDialog({ title: 'ยกเลิกบิล', message: `${b.bill_no} · ${money(b.total)} บาท`, danger: true, okText: 'ยกเลิกบิล',
      input: { placeholder: 'เหตุผล', choices: ['คิดเงินผิด', 'ลูกค้าเปลี่ยนใจ', 'กดซ้ำ'] } });
    if (why) run(async () => { await pos.voidBill(b.id, why); setOpen(null); await qc.invalidateQueries(); }, 'ยกเลิกบิลแล้ว');
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input className="input !w-auto" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <input className="input !w-auto flex-1" type="search" placeholder="ค้นหาเลขบิล / โต๊ะ" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <State query={bills} empty={rows?.length === 0 && 'ไม่มีบิล'}>
        {rows?.map((b) => (
          <button key={b.id} className="card flex w-full cursor-pointer items-center justify-between gap-3 text-left" onClick={() => setOpen(b)}>
            <span><b>{b.bill_no}</b> · {b.table_name}<br /><span className="text-sm text-stone-500">{dateTime(b.paid_at)}</span></span>
            <span className={`text-lg font-bold ${b.status === 'void' ? 'text-red-700 line-through' : ''}`}>{money(b.total)}</span>
          </button>
        ))}
      </State>
      {open && settings.data && (
        <Modal title={open.bill_no} onClose={() => setOpen(null)}>
          <Receipt bill={open} shop={settings.data} copy />
          {open.void_reason && <p className="mt-2 text-red-700">เหตุผลยกเลิก: {open.void_reason}</p>}
          {me.role === 'owner' && open.status === 'paid' && (
            <button className="btn btn-bad no-print mt-3 w-full" disabled={busy} onClick={() => voidIt(open)}>ยกเลิกบิล</button>
          )}
        </Modal>
      )}
    </div>
  );
}
