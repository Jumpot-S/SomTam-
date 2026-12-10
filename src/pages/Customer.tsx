import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { addLine, cartCount, cartTotal, CartView, MenuGrid } from '../components/MenuOrder';
import { Modal, State, toast, useAction } from '../components/ui';
import { money, spiceText, STATUS_TH, REQUEST_TH } from '../lib/format';
import { store } from '../lib/hooks';
import { callStaff, getTableStatus, placeOrder } from '../services/customer';
import { fetchMenu } from '../services/menu';
import type { CartLine, ServiceRequest } from '../types';

export default function Customer() {
  const { token = '' } = useParams();
  const qc = useQueryClient();
  const status = useQuery({
    queryKey: ['table', token], queryFn: () => getTableStatus(token), refetchInterval: 10_000,
    refetchOnWindowFocus: true, retry: (n, e) => n < 2 && !e.message.includes('INVALID_TABLE'),
  });
  const menu = useQuery({ queryKey: ['menu'], queryFn: fetchMenu, refetchInterval: 60_000 });
  const [cart, setCart] = useState<CartLine[]>(() => store.get(`cart:${token}`, []));
  useEffect(() => store.set(`cart:${token}`, cart), [cart, token]);
  const [view, setView] = useState<'menu' | 'orders'>('menu');
  const [en, setEn] = useState(false);
  const [sheet, setSheet] = useState<'cart' | 'help' | null>(null);
  const [note, setNote] = useState('');
  const [busy, run] = useAction();

  if (status.error?.message.includes('INVALID_TABLE'))
    return <p className="p-10 text-center text-xl font-bold">QR นี้ใช้ไม่ได้<br />กรุณาเรียกพนักงาน</p>;

  const send = () => run(async () => {
    const r = await placeOrder(token, cart, note);
    setCart([]); setNote(''); setSheet(null); setView('orders');
    toast(`ส่งออเดอร์แล้ว #${r.order_no}`);
    qc.invalidateQueries({ queryKey: ['table', token] });
  });
  const call = (t: ServiceRequest['type']) => run(async () => { await callStaff(token, t); setSheet(null); }, 'แจ้งพนักงานแล้ว');

  return (
    <div className="mx-auto max-w-4xl px-3 pb-28">
      <header className="flex items-center justify-between gap-2 py-3">
        <div>
          <h1 className="text-xl font-bold text-chili">{status.data?.shop ?? '…'}</h1>
          <p className="font-semibold">{status.data?.table}</p>
        </div>
        <div className="flex gap-2">
          <button className="btn" onClick={() => setEn(!en)}>{en ? 'ไทย' : 'EN'}</button>
          <button className="btn" onClick={() => setSheet('help')}>{en ? 'Call staff' : 'เรียกพนักงาน'}</button>
        </div>
      </header>
      <div className="grid grid-cols-2 gap-2">
        <button className={`btn ${view === 'menu' ? 'btn-on' : ''}`} onClick={() => setView('menu')}>{en ? 'Menu' : 'เมนู'}</button>
        <button className={`btn ${view === 'orders' ? 'btn-on' : ''}`} onClick={() => setView('orders')}>
          {en ? 'My orders' : 'ออเดอร์ของโต๊ะ'}{status.data?.orders.length ? ` (${status.data.orders.length})` : ''}
        </button>
      </div>

      {view === 'menu' ? (
        <State query={menu}>{menu.data && <MenuGrid menu={menu.data} en={en} onAdd={(l) => setCart((c) => addLine(c, l))} />}</State>
      ) : (
        <State query={status} empty={status.data?.orders.length === 0 && 'ยังไม่มีออเดอร์'}>
          <div className="mt-3 space-y-3">
            {status.data?.orders.map((o) => (
              <div key={o.order_no} className="card">
                <p className="flex justify-between font-bold"><span>ออเดอร์ #{o.order_no}</span><span className="text-chili">{STATUS_TH[o.status]}</span></p>
                {o.items.map((i, k) => (
                  <p key={k} className={`flex justify-between gap-2 ${i.status === 'cancelled' || o.status === 'cancelled' ? 'text-stone-400 line-through' : ''}`}>
                    <span>{i.qty} × {i.name} <span className="text-sm text-stone-500">{[spiceText(i.spice), ...i.options.map((x) => x.name)].filter(Boolean).join(' · ')}</span></span>
                    <span>{money(i.total)}</span>
                  </p>
                ))}
              </div>
            ))}
            <p className="card flex justify-between text-lg font-bold"><span>ยอดรวมโต๊ะ</span><span>{money(status.data?.total)}</span></p>
          </div>
        </State>
      )}

      {cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t bg-white p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          <button className="btn btn-main mx-auto flex w-full max-w-4xl justify-between" onClick={() => setSheet('cart')}>
            <span>{en ? 'Cart' : 'ตะกร้า'} ({cartCount(cart)})</span><span>{money(cartTotal(cart))}</span>
          </button>
        </div>
      )}
      {sheet === 'cart' && (
        <Modal title="ยืนยันการสั่ง" onClose={() => setSheet(null)}>
          <CartView cart={cart} onChange={setCart} />
          <input className="input my-3" maxLength={200} placeholder="หมายเหตุถึงร้าน" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="btn btn-main w-full" disabled={busy || !cart.length} onClick={send}>
            {busy ? 'กำลังส่ง…' : `ส่งออเดอร์ · ${money(cartTotal(cart))}`}
          </button>
        </Modal>
      )}
      {sheet === 'help' && (
        <Modal title="ให้พนักงานช่วย" onClose={() => setSheet(null)}>
          <div className="grid grid-cols-2 gap-3">
            {(Object.keys(REQUEST_TH) as ServiceRequest['type'][]).map((t) => (
              <button key={t} className="btn min-h-16" disabled={busy} onClick={() => call(t)}>{REQUEST_TH[t]}</button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
