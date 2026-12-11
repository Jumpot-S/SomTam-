import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Qr from '../../components/Qr';
import { State, useAction } from '../../components/ui';
import { remove, save } from '../../services/owner';
import { getSettings, getTables } from '../../services/pos';
import type { DiningTable } from '../../types';
import { confirmDialog, promptDialog } from '../../components/Dialog';

const orderUrl = (t: DiningTable) => `${window.location.origin}${import.meta.env.BASE_URL}#/t/${t.qr_token}`;
const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

export default function Tables() {
  const qc = useQueryClient();
  const tables = useQuery({ queryKey: ['tables'], queryFn: getTables });
  const settings = useQuery({ queryKey: ['settings'], queryFn: getSettings });
  const [name, setName] = useState('');
  const [print, setPrint] = useState(false);
  const [busy, run] = useAction();
  const mutate = (fn: () => Promise<unknown>) => run(async () => { await fn(); await qc.invalidateQueries({ queryKey: ['tables'] }); }, 'บันทึกแล้ว');
  const active = tables.data?.filter((t) => t.active) ?? [];

  if (print)
    return (
      <div>
        <style>{'@page { size: A4; margin: 8mm; }'}</style>
        <div className="no-print mb-3 flex gap-2">
          <button className="btn btn-main" onClick={() => window.print()}>พิมพ์</button>
          <button className="btn" onClick={() => setPrint(false)}>กลับ</button>
        </div>
        <div className="print-area grid grid-cols-2 gap-[4mm] bg-white" style={{ width: '194mm' }}>
          {active.map((t) => (
            <div key={t.id} className="flex h-[90mm] break-inside-avoid flex-col items-center justify-center border border-dashed border-black text-center">
              <b className="text-xl">{settings.data?.shop_name}</b>
              <b className="text-2xl">{t.name}</b>
              <Qr text={orderUrl(t)} size={200} label={`QR ${t.name}`} />
              <p>สแกนเพื่อสั่งอาหาร / Scan to order</p>
            </div>
          ))}
        </div>
      </div>
    );

  return (
    <div className="space-y-3">
      <form className="flex flex-wrap gap-2" onSubmit={(e) => {
        e.preventDefault();
        mutate(() => save('dining_tables', { name: name.trim(), sort_order: (tables.data?.length ?? 0) + 1 })).then((ok) => ok && setName(''));
      }}>
        <input className="input !w-auto flex-1" required placeholder="ชื่อโต๊ะใหม่ เช่น A3" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-main" disabled={busy}>+ เพิ่มโต๊ะ</button>
        <button type="button" className="btn" disabled={!active.length} onClick={() => setPrint(true)}>พิมพ์ QR</button>
      </form>
      <State query={tables} empty={tables.data?.length === 0 && 'ยังไม่มีโต๊ะ'}>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {tables.data?.map((t) => (
            <div key={t.id} className={`card space-y-2 ${t.active ? '' : 'opacity-60'}`}>
              <b className="text-xl">{t.name}</b>{!t.active && ' (ปิดใช้งาน)'}
              <Qr text={orderUrl(t)} size={140} label={`QR ${t.name}`} />
              <div className="grid grid-cols-2 gap-2">
                <button className="btn" onClick={async () => { const n = await promptDialog({ title: 'แก้ชื่อโต๊ะ', input: { value: t.name } }); if (n) mutate(() => save('dining_tables', { id: t.id, name: n })); }}>แก้ชื่อ</button>
                <button className="btn" onClick={() => mutate(() => save('dining_tables', { id: t.id, active: !t.active }))}>{t.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</button>
                <button className="btn" onClick={async () => (await confirmDialog({ title: `เปลี่ยน QR ${t.name}`, message: 'QR เดิมจะใช้ไม่ได้ทันที', okText: 'เปลี่ยน QR', danger: true })) && mutate(() => save('dining_tables', { id: t.id, qr_token: newToken() }))}>เปลี่ยน QR ใหม่</button>
                <a className="btn" href={orderUrl(t)} target="_blank" rel="noreferrer">ลองสั่ง</a>
                <button className="btn btn-bad col-span-2" onClick={async () => (await confirmDialog({ title: `ลบ ${t.name}`, message: 'ลบแล้วกู้คืนไม่ได้', okText: 'ลบ', danger: true })) && mutate(() => remove('dining_tables', t.id))}>ลบ</button>
              </div>
            </div>
          ))}
        </div>
      </State>
    </div>
  );
}
