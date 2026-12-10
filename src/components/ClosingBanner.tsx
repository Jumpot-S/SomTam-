import { useQuery } from '@tanstack/react-query';
import { dateTh, shift, today } from '../lib/format';
import { exportMonth } from '../lib/export';
import { getSettings } from '../services/pos';
import { useAction } from './ui';

/** เตือน 7 วันสุดท้ายของเดือน และระหว่างช่วงผ่อนผันก่อนระบบลบรายละเอียดบิล */
export default function ClosingBanner() {
  const [busy, run] = useAction();
  const { data } = useQuery({ queryKey: ['settings'], queryFn: getSettings });
  const now = today();
  const day = Number(now.slice(8));
  const thisMonth = `${now.slice(0, 7)}-01`;
  const lastDay = Number(shift(shift(thisMonth, 'month', 1), 'day', -1).slice(8));
  const month = data && day <= data.purge_grace_days ? shift(thisMonth, 'month', -1) : day > lastDay - 7 ? thisMonth : null;
  if (!month) return null;
  return (
    <div className="no-print flex flex-wrap items-center justify-center gap-3 border-b border-amber-300 bg-amber-100 p-2 text-sm">
      ระบบจะลบรายละเอียดบิลเดือน {dateTh(month, { month: 'long', year: 'numeric' })} เมื่อปิดยอด — ดาวน์โหลดเก็บไว้ก่อน
      <button className="btn" disabled={busy} onClick={() => run(() => exportMonth(month))}>ดาวน์โหลด Excel</button>
    </div>
  );
}
