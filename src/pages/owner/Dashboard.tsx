import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { State, useAction } from '../../components/ui';
import { csv, xlsx } from '../../lib/export';
import { dateTh, money, shift, today } from '../../lib/format';
import { getDashboard } from '../../services/owner';
import type { Dashboard as Data, Period, Totals } from '../../types';

const PERIODS: [Period, string][] = [['day', 'วัน'], ['week', 'สัปดาห์'], ['month', 'เดือน'], ['year', 'ปี']];
const COLORS = ['#c2410c', '#4d7c0f'];

export default function Dashboard() {
  const [period, setPeriod] = useState<Period>('day');
  const [anchor, setAnchor] = useState(today);
  const [busy, run] = useAction();
  const query = useQuery({
    queryKey: ['dashboard', period, anchor], queryFn: () => getDashboard(period, anchor),
    refetchInterval: period === 'day' && anchor === today() ? 60_000 : false,
  });
  const d = query.data;
  const range = d && (period === 'day' ? dateTh(d.start, { dateStyle: 'full' })
    : period === 'year' ? dateTh(d.start, { year: 'numeric' })
    : period === 'month' ? dateTh(d.start, { month: 'long', year: 'numeric' })
    : `${dateTh(d.start)} – ${dateTh(d.end)}`);
  const label = (l: string) => period === 'day' ? l : period === 'year' ? dateTh(`${l}-01`, { month: 'short' }) : dateTh(l, { day: 'numeric' });
  const rows = (x: Data) => x.series.map((s) => ({ ช่วง: s.label, ยอดสุทธิ: Number(s.net_sales), จำนวนบิล: s.bills }));
  const toExcel = (x: Data) => run(() => xlsx(`sales-${x.period}-${x.start}.xlsx`, {
    สรุป: [{ เริ่ม: x.start, ถึง: x.end, ...x.current }], กราฟ: rows(x),
    เมนูขายดี: x.top_menus.map((m) => ({ เมนู: m.name, จำนวน: m.qty, ยอดเงิน: Number(m.sales) })),
  }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {PERIODS.map(([p, t]) => <button key={p} className={`btn ${period === p ? 'btn-on' : ''}`} onClick={() => setPeriod(p)}>{t}</button>)}
        <button className="btn" aria-label="ช่วงก่อนหน้า" onClick={() => setAnchor(shift(anchor, period, -1))}>◀</button>
        <input className="input !w-auto" type="date" value={anchor} onChange={(e) => e.target.value && setAnchor(e.target.value)} />
        <button className="btn" aria-label="ช่วงถัดไป" onClick={() => setAnchor(shift(anchor, period, 1))}>▶</button>
        {d && <><button className="btn ml-auto" disabled={busy} onClick={() => toExcel(d)}>Excel</button>
          <button className="btn" onClick={() => csv(`sales-${d.start}.csv`, rows(d))}>CSV</button></>}
      </div>
      <State query={query}>
        {d && (
          <>
            <h1 className="text-xl font-bold">{range}</h1>
            {!d.detail_available && <p className="rounded-xl bg-amber-100 p-3">เดือนนี้ปิดยอดแล้ว — แสดงเฉพาะยอดสรุป</p>}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi d={d} k="net_sales" label="ยอดขายสุทธิ" cash />
              <Kpi d={d} k="bills" label="จำนวนบิล" />
              <Kpi d={d} k="avg_bill" label="เฉลี่ยต่อบิล" cash />
              <Kpi d={d} k="guests" label="จำนวนลูกค้า" />
              <Kpi d={d} k="discount" label="ส่วนลดรวม" cash />
              <Kpi d={d} k="voids" label="บิลยกเลิก" />
              <Kpi d={d} k="qr_orders" label="ออเดอร์ผ่าน QR" />
              <Kpi d={d} k="items" label="จำนวนจาน" />
            </div>
            <Chart title="ยอดขาย"><BarChart data={d.series.map((s) => ({ name: label(s.label), v: Number(s.net_sales) }))}>
              <CartesianGrid vertical={false} /><XAxis dataKey="name" fontSize={12} /><YAxis width={50} fontSize={12} />
              <Tooltip formatter={(v) => [money(+v), 'ยอดสุทธิ']} /><Bar dataKey="v" fill={COLORS[0]} />
            </BarChart></Chart>
            <div className="grid gap-3 md:grid-cols-2">
              <Donut title="เงินสด vs โอน" data={[['เงินสด', d.current.cash], ['โอน', d.current.transfer]]} />
              <Donut title="ทานที่ร้าน vs กลับบ้าน (บิล)" data={[['ทานที่ร้าน', d.current.dine_in], ['กลับบ้าน', d.current.takeaway]]} />
            </div>
            <Chart title="ชั่วโมงขายดี"><BarChart data={d.hours.map((h) => ({ name: `${h.hour}:00`, v: Number(h.net_sales) }))}>
              <XAxis dataKey="name" fontSize={12} /><YAxis width={50} fontSize={12} />
              <Tooltip formatter={(v) => [money(+v), 'ยอด']} /><Bar dataKey="v" fill={COLORS[1]} />
            </BarChart></Chart>
            <div className="card">
              <h2 className="mb-2 font-bold">Top 10 เมนู</h2>
              {d.top_menus.length === 0 ? <p className="text-stone-500">ยังไม่มีข้อมูล</p> : (
                <table className="w-full">
                  <thead><tr className="text-left text-sm text-stone-500"><th>เมนู</th><th className="text-right">จำนวน</th><th className="text-right">ยอดเงิน</th></tr></thead>
                  <tbody>{d.top_menus.map((m) => <tr key={m.name} className="border-t"><td className="py-2">{m.name}</td><td className="text-right">{m.qty}</td><td className="text-right">{money(m.sales)}</td></tr>)}</tbody>
                </table>
              )}
            </div>
          </>
        )}
      </State>
    </div>
  );
}

function Kpi({ d, k, label, cash }: { d: Data; k: keyof Totals; label: string; cash?: boolean }) {
  const now = Number(d.current[k]), before = Number(d.previous[k]);
  const pct = before ? ((now - before) / before) * 100 : null;
  return (
    <div className="card">
      <p className="text-sm text-stone-500">{label}</p>
      <p className="text-2xl font-bold">{cash ? money(now) : now.toLocaleString('th-TH')}</p>
      <p className={`text-sm ${pct === null || pct === 0 ? 'text-stone-400' : pct > 0 ? 'text-green-700' : 'text-red-700'}`}>
        {pct === null ? 'ไม่มีข้อมูลช่วงก่อน' : `${pct > 0 ? '▲' : pct < 0 ? '▼' : ''} ${Math.abs(pct).toFixed(1)}% จากช่วงก่อน`}
      </p>
    </div>
  );
}
function Chart({ title, children }: { title: string; children: React.ReactElement }) {
  return <div className="card"><h2 className="mb-2 font-bold">{title}</h2><ResponsiveContainer width="100%" height={240}>{children}</ResponsiveContainer></div>;
}
function Donut({ title, data }: { title: string; data: [string, number][] }) {
  const rows = data.map(([name, v]) => ({ name, value: Number(v) }));
  return (
    <Chart title={title}>
      <PieChart>
        <Pie data={rows} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} isAnimationActive={false}>
          {rows.map((r, i) => <Cell key={r.name} fill={COLORS[i]} />)}
        </Pie>
        <Tooltip formatter={(v) => (+v).toLocaleString('th-TH')} /><Legend />
      </PieChart>
    </Chart>
  );
}
