import { useQuery, useQueryClient } from '@tanstack/react-query';
import { State, useAction } from '../../components/ui';
import { exportMonth } from '../../lib/export';
import { dateTh, dateTime, money, shift, today } from '../../lib/format';
import { closeMonth, getMonthly, getPurgeLog } from '../../services/owner';
import { confirmDialog, promptDialog } from '../../components/Dialog';

const month = (m: string) => dateTh(m, { month: 'long', year: 'numeric' });

export default function History() {
  const qc = useQueryClient();
  const monthly = useQuery({ queryKey: ['monthly'], queryFn: getMonthly });
  const log = useQuery({ queryKey: ['purge'], queryFn: getPurgeLog });
  const [busy, run] = useAction();
  const prev = shift(today(), 'month', -1);
  const close = async () => {
    if (!(await confirmDialog({ title: `ปิดยอด ${month(prev)}`, message: 'รายละเอียดบิลของเดือนนั้นจะถูกลบถาวร', okText: 'ต่อไป', danger: true }))) return;
    if (!(await promptDialog({ title: 'ยืนยันอีกครั้ง', message: 'พิมพ์คำว่า “ลบ”', okText: 'ปิดยอด', danger: true, input: { mustEqual: 'ลบ' } }))) return;
    run(async () => { await closeMonth(prev); await qc.invalidateQueries(); }, 'ปิดยอดแล้ว');
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button className="btn" disabled={busy} onClick={() => run(() => exportMonth(prev))}>ดาวน์โหลดบิล {month(prev)}</button>
        <button className="btn btn-bad" disabled={busy} onClick={close}>ปิดยอดเดือนที่แล้วตอนนี้</button>
      </div>
      <h1 className="text-xl font-bold">ประวัติรายเดือน</h1>
      <State query={monthly} empty={monthly.data?.length === 0 && 'ยังไม่มีเดือนที่ปิดยอด'}>
        <div className="card overflow-x-auto">
          <table className="w-full text-right whitespace-nowrap">
            <thead><tr className="text-sm text-stone-500"><th className="text-left">เดือน</th><th className="px-3">ยอดสุทธิ</th><th className="px-3">บิล</th><th className="px-3">เฉลี่ย/บิล</th><th className="px-3">วันที่เปิด</th><th>วันขายดี</th></tr></thead>
            <tbody>{monthly.data?.map((m) => (
              <tr key={m.month} className="border-t">
                <td className="py-2 text-left">{month(m.month)}</td><td className="px-3 font-bold">{money(m.net_sales)}</td><td className="px-3">{m.bills_count}</td>
                <td className="px-3">{money(m.avg_bill)}</td><td className="px-3">{m.days_open}</td>
                <td>{m.best_day ? `${dateTh(m.best_day)} (${money(m.best_day_sales)})` : '-'}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </State>
      <h2 className="font-bold">ประวัติการลบข้อมูล</h2>
      <State query={log} empty={log.data?.length === 0 && 'ยังไม่เคยลบ'}>
        <ul className="card divide-y text-sm">
          {log.data?.map((l) => <li key={l.id} className="py-2">{dateTime(l.run_at)} — เดือน {month(l.month)}: บิล {l.bills_deleted}, ออเดอร์ {l.orders_deleted}, รอบโต๊ะ {l.sessions_deleted}</li>)}
        </ul>
      </State>
    </div>
  );
}
