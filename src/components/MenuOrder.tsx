import { useState } from 'react';
import { money, spiceText } from '../lib/format';
import type { CartLine, Menu, MenuItem } from '../types';
import { Modal, toast } from './ui';

export const cartTotal = (c: CartLine[]) => c.reduce((s, l) => s + l.unit * l.qty, 0);
export const cartCount = (c: CartLine[]) => c.reduce((s, l) => s + l.qty, 0);

export function addLine(cart: CartLine[], line: CartLine) {
  return cart.some((l) => l.key === line.key)
    ? cart.map((l) => (l.key === line.key ? { ...l, qty: Math.min(50, l.qty + line.qty) } : l))
    : [...cart, line];
}

export function MenuGrid({ menu, en, onAdd, search = '' }: { menu: Menu; en?: boolean; onAdd: (l: CartLine) => void; search?: string }) {
  const [cat, setCat] = useState<number | null>(null);
  const [item, setItem] = useState<MenuItem | null>(null);
  const label = (m: MenuItem) => (en && m.name_en) || m.name;
  const cats = menu.categories.filter((c) => c.active);
  const hidden = new Set(menu.categories.filter((c) => !c.active).map((c) => c.id));
  const items = menu.items.filter((m) => m.active && !hidden.has(m.category_id!) &&
    (search ? `${m.name} ${m.name_en}`.toLowerCase().includes(search.toLowerCase()) : cat === null || m.category_id === cat));
  return (
    <>
      <div className="sticky top-0 z-10 -mx-3 mb-3 flex gap-2 overflow-x-auto bg-cream px-3 py-2">
        {[{ id: null, name: en ? 'All' : 'ทั้งหมด' }, ...cats].map((c) => (
          <button key={c.id ?? 0} className={`btn shrink-0 ${cat === c.id ? 'btn-on' : ''}`} onClick={() => setCat(c.id)}>{c.name}</button>
        ))}
      </div>
      {items.length === 0 && <p className="p-8 text-center text-stone-500">ไม่มีเมนู</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {items.map((m) => (
          <button key={m.id} disabled={!m.is_available} onClick={() => setItem(m)}
            className="card flex cursor-pointer flex-col overflow-hidden !p-0 text-left disabled:cursor-not-allowed disabled:opacity-50">
            {m.image_url && <img src={m.image_url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />}
            <span className="flex flex-1 flex-col p-3">
              <span className="font-semibold">{label(m)}</span>
              <span className="mt-auto flex items-center justify-between pt-1 font-bold text-chili">
                {money(m.price)}
                {!m.is_available && <span className="rounded bg-stone-800 px-2 text-sm text-white">หมด</span>}
              </span>
            </span>
          </button>
        ))}
      </div>
      {item && <ItemDialog menu={menu} item={item} title={label(item)} onClose={() => setItem(null)}
        onAdd={(l) => { onAdd(l); setItem(null); toast(`เพิ่ม ${l.name} แล้ว`); }} />}
    </>
  );
}

function ItemDialog({ menu, item, title, onClose, onAdd }: {
  menu: Menu; item: MenuItem; title: string; onClose: () => void; onAdd: (l: CartLine) => void;
}) {
  const [spice, setSpice] = useState(item.has_spice_level ? 3 : null);
  const [picked, setPicked] = useState<number[]>([]);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const groups = menu.groups.filter((g) => menu.links.some((l) => l.menu_item_id === item.id && l.group_id === g.id));
  const opts = (gid: number) => menu.options.filter((o) => o.group_id === gid && o.active);
  const chosen = menu.options.filter((o) => picked.includes(o.id));
  const unit = Number(item.price) + chosen.reduce((s, o) => s + Number(o.extra_price), 0);
  const short = groups.find((g) => chosen.filter((o) => o.group_id === g.id).length < g.min_select);

  const toggle = (id: number, gid: number, max: number) => setPicked((p) => {
    if (p.includes(id)) return p.filter((x) => x !== id);
    const same = p.filter((x) => opts(gid).some((o) => o.id === x));
    if (same.length >= max) return max === 1 ? [...p.filter((x) => !same.includes(x)), id] : p;
    return [...p, id];
  });
  const add = () => {
    const option_ids = [...picked].sort((a, b) => a - b);
    onAdd({
      key: [item.id, spice, option_ids.join('.'), note.trim()].join('|'), menu_item_id: item.id, name: item.name,
      unit, qty, spice_level: spice, option_ids, option_names: chosen.map((o) => o.name), note: note.trim(),
    });
  };
  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-4">
        {item.description && <p className="text-stone-600">{item.description}</p>}
        {item.has_spice_level && (
          <fieldset>
            <legend className="mb-2 font-bold">ความเผ็ด</legend>
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3, 5, 7, 10].map((n) => (
                <button key={n} className={`btn !px-1 ${spice === n ? 'btn-on' : ''}`} onClick={() => setSpice(n)}>{spiceText(n)}</button>
              ))}
            </div>
          </fieldset>
        )}
        {groups.map((g) => (
          <fieldset key={g.id}>
            <legend className="mb-2 font-bold">{g.name} <span className="text-sm font-normal text-stone-500">(เลือกได้ {g.max_select}{g.min_select ? `, ขั้นต่ำ ${g.min_select}` : ''})</span></legend>
            <div className="flex flex-wrap gap-2">
              {opts(g.id).map((o) => (
                <button key={o.id} aria-pressed={picked.includes(o.id)} className={`btn ${picked.includes(o.id) ? 'btn-on' : ''}`}
                  onClick={() => toggle(o.id, g.id, g.max_select)}>
                  {o.name}{Number(o.extra_price) > 0 && ` +${Number(o.extra_price)}`}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
        <input className="input" maxLength={100} placeholder="หมายเหตุ" value={note} onChange={(e) => setNote(e.target.value)} />
        <Qty value={qty} onChange={(n) => setQty(Math.max(1, n))} />
        <button className="btn btn-main w-full" disabled={!!short} onClick={add}>
          {short ? `เลือก “${short.name}” ก่อน` : `เพิ่มลงตะกร้า · ${money(unit * qty)}`}
        </button>
      </div>
    </Modal>
  );
}

function Qty({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center justify-center gap-3">
      <button className="btn w-11 text-xl" aria-label="ลด" onClick={() => onChange(value - 1)}>−</button>
      <span className="w-10 text-center text-xl font-bold">{value}</span>
      <button className="btn w-11 text-xl" aria-label="เพิ่ม" onClick={() => onChange(Math.min(50, value + 1))}>+</button>
    </div>
  );
}

export function CartView({ cart, onChange }: { cart: CartLine[]; onChange: (c: CartLine[]) => void }) {
  if (!cart.length) return <p className="py-6 text-center text-stone-500">ยังไม่มีรายการ</p>;
  return (
    <ul className="divide-y">
      {cart.map((l) => (
        <li key={l.key} className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{l.name}</p>
            <p className="text-sm text-stone-600">{[spiceText(l.spice_level), ...l.option_names, l.note].filter(Boolean).join(' · ')}</p>
            <p className="text-sm font-bold text-chili">{money(l.unit * l.qty)}</p>
          </div>
          <Qty value={l.qty} onChange={(n) => onChange(n < 1 ? cart.filter((x) => x.key !== l.key) : cart.map((x) => (x.key === l.key ? { ...x, qty: n } : x)))} />
        </li>
      ))}
    </ul>
  );
}
