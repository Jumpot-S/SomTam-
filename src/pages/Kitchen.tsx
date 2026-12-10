import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { State, useAction } from '../components/ui';
import { minutesSince, spiceText } from '../lib/format';
import { useBeepOnNew, useRealtime, useWakeLock } from '../lib/hooks';
import { getKitchen, setOrderStatus } from '../services/pos';
import type { Order } from '../types';

const items = (o: Order) => o.order_items.filter((i) => i.status === 'active');

export default function Kitchen() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['kitchen'], queryFn: getKitchen, refetchInterval: 10_000, refetchIntervalInBackground: true });
  const live = useRealtime(['orders', 'order_items'], ['kitchen']);
  const [byMenu, setByMenu] = useState(false);
  const [busy, run] = useAction();
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(t); }, []);
  useWakeLock();
  const orders = query.data?.filter((o) => items(o).length);
  useBeepOnNew(orders?.map((o) => o.id));

  const sums = new Map<string, number>();
  orders?.forEach((o) => items(o).forEach((i) => {
    const k = [i.name_snapshot, spiceText(i.spice_level), ...i.options_snapshot.map((x) => x.name)].filter(Boolean).join(' · ');
    sums.set(k, (sums.get(k) ?? 0) + i.qty);
  }));
  const next = (o: Order) => run(async () => {
    await setOrderStatus(o.id, o.status === 'accepted' ? 'cooking' : 'served');
    await qc.invalidateQueries({ queryKey: ['kitchen'] });
  });

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-bold">ครัว ({orders?.length ?? 0})</h1>
        <span className={`text-sm ${live ? 'text-papaya' : 'text-stone-500'}`}>{live ? '● เรียลไทม์' : '○ อัปเดตทุก 10 วินาที'}</span>
        <button className="btn ml-auto" onClick={() => setByMenu(!byMenu)}>{byMenu ? 'ดูแยกออเดอร์' : 'รวมเมนู'}</button>
      </div>
      <p className="mb-3 text-sm text-stone-500">แตะหน้าจอหนึ่งครั้งเพื่อเปิดเสียงแจ้งเตือน</p>
      <State query={query} empty={orders?.length === 0 && 'ยังไม่มีออเดอร์'}>
        {byMenu ? (
          <ul className="card divide-y text-2xl">
            {[...sums].sort((a, b) => b[1] - a[1]).map(([k, n]) => <li key={k} className="flex justify-between gap-3 py-3"><span>{k}</span><b>× {n}</b></li>)}
          </ul>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {orders?.map((o) => {
              const wait = minutesSince(o.created_at);
              const color = wait >= 15 ? 'border-red-600' : wait >= 10 ? 'border-orange-500' : 'border-stone-300';
              return (
                <article key={o.id} className={`card flex flex-col border-4 ${color} ${o.status === 'cooking' ? '!bg-amber-50' : ''}`}>
                  <header className="flex justify-between gap-2">
                    <b className="text-3xl">{o.dining_tables?.name ?? 'กลับบ้าน'}</b>
                    <span className={`text-right font-bold ${wait >= 15 ? 'text-red-600' : wait >= 10 ? 'text-orange-600' : ''}`}>#{o.order_no}<br />{wait} นาที</span>
                  </header>
                  <ul className="my-2 flex-1 divide-y">
                    {items(o).map((i) => (
                      <li key={i.id} className="py-2">
                        <p className="text-2xl font-bold">{i.qty} × {i.name_snapshot}</p>
                        {i.spice_level !== null && <p className="text-xl font-bold text-chili">{spiceText(i.spice_level)}</p>}
                        <p className="flex flex-wrap gap-1 text-lg">
                          {i.options_snapshot.map((x) => (
                            <span key={x.id} className={`rounded px-2 ${x.name.startsWith('ไม่') ? 'bg-red-600 font-bold text-white' : 'bg-stone-100'}`}>{x.name}</span>
                          ))}
                        </p>
                        {i.note && <p className="text-lg font-semibold text-red-700">{i.note}</p>}
                      </li>
                    ))}
                  </ul>
                  {o.note && <p className="mb-2 rounded bg-amber-200 p-2 text-lg font-bold">{o.note}</p>}
                  <button className={`btn min-h-14 w-full text-xl ${o.status === 'accepted' ? 'btn-main' : 'btn-ok'}`} disabled={busy} onClick={() => next(o)}>
                    {o.status === 'accepted' ? 'เริ่มทำ' : 'เสิร์ฟแล้ว'}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </State>
    </div>
  );
}
