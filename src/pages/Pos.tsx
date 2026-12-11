import { useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Checkout, { sessionLines } from '../components/Checkout';
import { addLine, cartTotal, CartView, MenuGrid } from '../components/MenuOrder';
import { Modal, State, toast, useAction } from '../components/ui';
import { money, minutesSince, REQUEST_TH, spiceText, STATUS_TH } from '../lib/format';
import { useBeepOnNew, useRealtime } from '../lib/hooks';
import type { Me } from '../services/auth';
import { fetchMenu } from '../services/menu';
import * as pos from '../services/pos';
import type { CartLine, DiningTable, OrderItem, Session } from '../types';
import { confirmDialog, promptDialog } from '../components/Dialog';

type Target = { table: DiningTable | null; session: Session | null };

export default function Pos() {
  const me = useOutletContext<Me>();
  const qc = useQueryClient();
  const opts = { refetchInterval: 15_000 };
  const tables = useQuery({ queryKey: ['tables'], queryFn: pos.getTables });
  const sessions = useQuery({ queryKey: ['sessions'], queryFn: pos.getSessions, ...opts });
  const requests = useQuery({ queryKey: ['requests'], queryFn: pos.getRequests, ...opts });
  const live = useRealtime(['table_sessions', 'orders', 'order_items', 'service_requests'], ['sessions', 'requests']);
  const [sel, setSel] = useState<{ table?: number; session?: string } | null>(null);
  const [ordering, setOrdering] = useState<Target | null>(null);
  const [paying, setPaying] = useState<Session | null>(null);
  const [guests, setGuests] = useState(2);
  const [busy, run] = useAction();
  const refresh = () => qc.invalidateQueries();
  const act = (fn: () => Promise<unknown>, ok?: string) => run(async () => { try { await fn(); } finally { await refresh(); } }, ok);

  useBeepOnNew(requests.data && sessions.data && [
    ...requests.data.map((r) => r.id),
    ...sessions.data.flatMap((s) => s.orders.filter((o) => o.status === 'pending').map((o) => o.id)),
  ]);

  const all = sessions.data ?? [];
  const takeaways = all.filter((s) => s.table_id === null);
  const table = tables.data?.find((t) => t.id === sel?.table) ?? null;
  const session = all.find((s) => (sel?.table ? s.table_id === sel.table : s.id === sel?.session)) ?? null;
  const name = (id: number | null) => tables.data?.find((t) => t.id === id)?.name ?? 'กลับบ้าน';
  const takeawayName = (s: Session) => `กลับบ้าน #${Math.min(...s.orders.map((o) => o.order_no), Infinity) || ''}`.replace(' #Infinity', '');

  const payRef = useRef<() => void>(() => {});
  payRef.current = () => session && setPaying(session);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'F2') { e.preventDefault(); setOrdering({ table, session }); }
      if (e.key === 'F12') { e.preventDefault(); payRef.current(); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [table, session]);

  const card = (s: Session | undefined, tableId?: number) => {
    const pending = s?.orders.some((o) => o.status === 'pending');
    const reqs = requests.data?.filter((r) => r.table_id === tableId) ?? [];
    if (reqs.some((r) => r.type === 'request_bill')) return ['bg-red-600 text-white', 'ขอเช็คบิล'];
    if (pending) return ['bg-orange-500 text-white animate-pulse', 'รอยืนยันออเดอร์'];
    if (reqs.length) return ['bg-orange-500 text-white', REQUEST_TH[reqs[0].type]];
    if (s) return ['bg-papaya text-white', `${money(sessionLines(s).total)} · ${minutesSince(s.opened_at)} นาที`];
    return ['bg-stone-200 text-stone-600', 'ว่าง'];
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_420px]">
      <section>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold">ผังโต๊ะ</h1>
          <span className={`text-sm ${live ? 'text-papaya' : 'text-stone-500'}`}>{live ? '● เรียลไทม์' : '○ อัปเดตทุก 15 วินาที'}</span>
          <button className="btn btn-main ml-auto" onClick={() => setOrdering({ table: null, session: null })}>+ สั่งกลับบ้าน</button>
        </div>
        {requests.data?.map((r) => (
          <div key={r.id} className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-amber-100 p-2 pl-4 font-semibold">
            {name(r.table_id)}: {REQUEST_TH[r.type]}
            <button className="btn" onClick={() => act(() => pos.doneRequest(r.id))}>รับทราบ</button>
          </div>
        ))}
        <State query={tables} empty={tables.data?.length === 0 && 'ยังไม่มีโต๊ะ'}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {tables.data?.filter((t) => t.active).map((t) => {
              const [color, text] = card(all.find((s) => s.table_id === t.id), t.id);
              return (
                <button key={t.id} onClick={() => setSel({ table: t.id })}
                  className={`min-h-24 cursor-pointer rounded-2xl p-3 text-left ${color} ${sel?.table === t.id ? 'ring-4 ring-stone-900' : ''}`}>
                  <b className="block text-xl">{t.name}</b><span className="text-sm">{text}</span>
                </button>
              );
            })}
            {takeaways.map((s) => {
              const [color, text] = card(s);
              return (
                <button key={s.id} onClick={() => setSel({ session: s.id })}
                  className={`min-h-24 cursor-pointer rounded-2xl p-3 text-left ${color} ${sel?.session === s.id ? 'ring-4 ring-stone-900' : ''}`}>
                  <b className="block text-lg">{takeawayName(s)}</b><span className="text-sm">{text}</span>
                </button>
              );
            })}
          </div>
        </State>
      </section>

      <section className="card h-fit">
        {!table && !session ? <p className="py-10 text-center text-stone-500">เลือกโต๊ะเพื่อดูรายละเอียด</p> : (
          <>
            <h2 className="text-xl font-bold">{table?.name ?? takeawayName(session!)}</h2>
            {!session && table && (
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <label className="label">จำนวนลูกค้า
                  <input className="input !w-28" type="number" min={1} max={99} value={guests} onChange={(e) => setGuests(+e.target.value)} />
                </label>
                <button className="btn btn-main" disabled={busy} onClick={() => act(() => pos.openTable(table.id, guests), 'เปิดโต๊ะแล้ว')}>เปิดโต๊ะ</button>
              </div>
            )}
            {session && <SessionDetail session={session} owner={me.role === 'owner'} busy={busy} act={act} />}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn" onClick={() => setOrdering({ table, session })}>+ สั่งอาหาร (F2)</button>
              {session && <button className="btn btn-main" onClick={() => setPaying(session)}>คิดเงิน (F12)</button>}
              {session && sessionLines(session).lines.length === 0 && (
                <button className="btn btn-bad col-span-2" disabled={busy}
                  onClick={async () => (await confirmDialog({ title: 'ปิดโต๊ะ', message: 'ปิดโต๊ะนี้โดยไม่คิดเงิน?', okText: 'ปิดโต๊ะ', danger: true })) && act(async () => { await pos.cancelSession(session.id); setSel(null); })}>
                  ปิดโต๊ะ (ไม่มีรายการ)
                </button>
              )}
            </div>
          </>
        )}
      </section>

      {ordering && <OrderModal target={ordering} onClose={() => setOrdering(null)}
        onDone={(sid) => { setOrdering(null); setSel(ordering.table ? { table: ordering.table.id } : { session: sid }); refresh(); }} />}
      {paying && <Checkout session={paying} title={name(paying.table_id)} onClose={() => { setPaying(null); refresh(); }} />}
    </div>
  );
}

function SessionDetail({ session, owner, busy, act }: {
  session: Session; owner: boolean; busy: boolean; act: (fn: () => Promise<unknown>, ok?: string) => void;
}) {
  const ask = (title: string, message: string) => promptDialog({ title, message, danger: true,
    input: { placeholder: 'เหตุผล', choices: ['ของหมด', 'สั่งผิด', 'ลูกค้าเปลี่ยนใจ'] } });
  const cancel = async (i: OrderItem) => {
    const why = await ask('ยกเลิกรายการ', `${i.qty} × ${i.name_snapshot}`);
    if (why) act(() => pos.cancelItem(i.id, [i.note, `ยกเลิก: ${why}`].filter(Boolean).join(' | ')));
  };
  return (
    <div className="mt-2 space-y-3">
      {[...session.orders].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((o) => (
        <div key={o.id} className={`rounded-xl border p-3 ${o.status === 'pending' ? 'border-orange-500 bg-orange-50' : ''}`}>
          <p className="flex justify-between text-sm font-bold">
            <span>#{o.order_no} · {o.source === 'qr' ? 'สั่งผ่าน QR' : 'พนักงานสั่ง'}</span><span>{STATUS_TH[o.status]}</span>
          </p>
          {o.note && <p className="text-sm text-red-700">หมายเหตุ: {o.note}</p>}
          {o.order_items.map((i) => {
            const off = i.status === 'cancelled' || o.status === 'cancelled';
            return (
              <div key={i.id} className={`flex items-center gap-2 py-1 ${off ? 'text-stone-400 line-through' : ''}`}>
                <div className="min-w-0 flex-1">
                  <p>{i.qty} × {i.name_snapshot}</p>
                  <p className="text-xs text-stone-500">{[spiceText(i.spice_level), ...i.options_snapshot.map((x) => x.name), i.note].filter(Boolean).join(' · ')}</p>
                </div>
                <span>{money(i.line_total)}</span>
                {!off && o.status !== 'pending' && (o.status !== 'served' || owner) && (
                  <button className="btn btn-bad !px-2 text-sm" disabled={busy} onClick={() => cancel(i)}>ยกเลิก</button>
                )}
              </div>
            );
          })}
          {o.status === 'pending' && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button className="btn btn-ok" disabled={busy} onClick={() => act(() => pos.setOrderStatus(o.id, 'accepted'), 'ส่งเข้าครัวแล้ว')}>รับ</button>
              <button className="btn btn-bad" disabled={busy} onClick={async () => { const why = await ask('ปฏิเสธออเดอร์', `ออเดอร์ #${o.order_no}`); if (why) act(() => pos.rejectOrder(o, why)); }}>ปฏิเสธ</button>
            </div>
          )}
        </div>
      ))}
      <p className="flex justify-between text-xl font-bold"><span>รวม</span><span>{money(sessionLines(session).total)}</span></p>
    </div>
  );
}

function OrderModal({ target, onClose, onDone }: { target: Target; onClose: () => void; onDone: (sessionId: string) => void }) {
  const menu = useQuery({ queryKey: ['menu'], queryFn: fetchMenu });
  const [cart, setCart] = useState<CartLine[]>([]);
  const [search, setSearch] = useState('');
  const [note, setNote] = useState('');
  const [busy, run] = useAction();
  const send = () => run(async () => {
    const r = await pos.staffOrder(target.table?.id ?? null, cart, note, target.session?.id ?? null);
    toast(`ส่งออเดอร์แล้ว #${r.order_no}`);
    onDone(r.session_id);
  });
  return (
    <Modal wide title={`สั่งอาหาร — ${target.table?.name ?? 'กลับบ้าน'}`} onClose={onClose}>
      <input className="input mb-1" autoFocus type="search" placeholder="ค้นหาเมนู" value={search} onChange={(e) => setSearch(e.target.value)} />
      <State query={menu}>{menu.data && <MenuGrid menu={menu.data} search={search} onAdd={(l) => setCart((c) => addLine(c, l))} />}</State>
      <div className="sticky -bottom-4 -mx-4 mt-3 max-h-[40dvh] overflow-y-auto border-t bg-white p-4">
        <CartView cart={cart} onChange={setCart} />
        <input className="input mb-2" maxLength={200} placeholder="หมายเหตุออเดอร์" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn btn-main w-full" disabled={busy || !cart.length} onClick={send}>ส่งเข้าครัว · {money(cartTotal(cart))}</button>
      </div>
    </Modal>
  );
}
