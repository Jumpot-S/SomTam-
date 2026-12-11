import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal, State, useAction } from '../../components/ui';
import { money } from '../../lib/format';
import { fetchMenu } from '../../services/menu';
import { insert, remove, save, setItemGroups, uploadImage } from '../../services/owner';
import type { Menu, MenuItem } from '../../types';
import { confirmDialog } from '../../components/Dialog';

type Field = [key: string, label: string, type: 'text' | 'number' | 'checkbox'];
type Row = Record<string, any>;
type Edit = { table: string; title: string; fields: Field[]; row: Row };

const CAT: Field[] = [['name', 'ชื่อหมวด', 'text'], ['sort_order', 'ลำดับ', 'number'], ['active', 'เปิดใช้', 'checkbox']];
const GROUP: Field[] = [['name', 'ชื่อกลุ่มตัวเลือก', 'text'], ['min_select', 'เลือกขั้นต่ำ', 'number'], ['max_select', 'เลือกได้สูงสุด', 'number'], ['sort_order', 'ลำดับ', 'number']];
const OPTION: Field[] = [['name', 'ชื่อตัวเลือก', 'text'], ['extra_price', 'ราคาเพิ่ม', 'number'], ['sort_order', 'ลำดับ', 'number'], ['active', 'เปิดใช้', 'checkbox']];

export default function ManageMenu() {
  const qc = useQueryClient();
  const menu = useQuery({ queryKey: ['menu'], queryFn: fetchMenu });
  const [tab, setTab] = useState<'items' | 'cats' | 'opts'>('items');
  const [edit, setEdit] = useState<Edit | null>(null);
  const [item, setItem] = useState<Partial<MenuItem> | null>(null);
  const [text, setText] = useState('');
  const [busy, run] = useAction();
  const reload = () => qc.invalidateQueries({ queryKey: ['menu'] });
  const m = menu.data;
  const newItem = { name: '', price: 0, category_id: m?.categories[0]?.id ?? null, has_spice_level: false, is_available: true, active: true, sort_order: 0 };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {([['items', 'เมนู'], ['cats', 'หมวด'], ['opts', 'ตัวเลือก']] as const).map(([k, t]) => (
          <button key={k} className={`btn ${tab === k ? 'btn-on' : ''}`} onClick={() => setTab(k)}>{t}</button>
        ))}
        <button className="btn btn-main ml-auto" onClick={() => {
          if (tab === 'items') setItem(newItem);
          if (tab === 'cats') setEdit({ table: 'categories', title: 'เพิ่มหมวด', fields: CAT, row: { name: '', sort_order: 0, active: true } });
          if (tab === 'opts') setEdit({ table: 'option_groups', title: 'เพิ่มกลุ่มตัวเลือก', fields: GROUP, row: { name: '', min_select: 0, max_select: 5, sort_order: 0 } });
        }}>+ เพิ่ม</button>
      </div>
      <State query={menu}>
        {m && tab === 'items' && (
          <>
            <input className="input" type="search" placeholder="ค้นหาเมนู" value={text} onChange={(e) => setText(e.target.value)} />
            {m.items.filter((i) => i.name.includes(text)).map((i) => (
              <div key={i.id} className={`card flex items-center gap-3 !p-3 ${i.active ? '' : 'opacity-50'}`}>
                {i.image_url && <img src={i.image_url} alt="" className="size-14 rounded-lg object-cover" />}
                <div className="min-w-0 flex-1">
                  <b>{i.name}</b>
                  <p className="text-sm text-stone-500">{m.categories.find((c) => c.id === i.category_id)?.name} · {money(i.price)}{!i.active && ' · เลิกขาย'}</p>
                </div>
                <button className={`btn ${i.is_available ? '' : 'btn-bad'}`} disabled={busy}
                  onClick={() => run(async () => { await save('menu_items', { id: i.id, is_available: !i.is_available }); await reload(); })}>
                  {i.is_available ? 'มีขาย' : 'หมด'}
                </button>
                <button className="btn" onClick={() => setItem(i)}>แก้ไข</button>
              </div>
            ))}
          </>
        )}
        {m && tab === 'cats' && m.categories.map((c) => (
          <div key={c.id} className="card flex items-center justify-between !p-3">
            <b>{c.name}{!c.active && ' (ปิด)'}</b>
            <button className="btn" onClick={() => setEdit({ table: 'categories', title: 'แก้หมวด', fields: CAT, row: c })}>แก้ไข</button>
          </div>
        ))}
        {m && tab === 'opts' && m.groups.map((g) => (
          <div key={g.id} className="card space-y-2">
            <div className="flex items-center gap-2">
              <b className="flex-1">{g.name}</b>
              <button className="btn" onClick={() => setEdit({ table: 'option_groups', title: 'แก้กลุ่ม', fields: GROUP, row: g })}>แก้กลุ่ม</button>
              <button className="btn" onClick={() => setEdit({ table: 'options', title: `เพิ่มใน ${g.name}`, fields: OPTION, row: { group_id: g.id, name: '', extra_price: 0, sort_order: 0, active: true } })}>+ ตัวเลือก</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {m.options.filter((o) => o.group_id === g.id).map((o) => (
                <button key={o.id} className={`btn ${o.active ? '' : 'opacity-50'}`} onClick={() => setEdit({ table: 'options', title: 'แก้ตัวเลือก', fields: OPTION, row: o })}>
                  {o.name} {Number(o.extra_price) > 0 && `+${Number(o.extra_price)}`}
                </button>
              ))}
            </div>
          </div>
        ))}
      </State>
      {edit && <EditDialog edit={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
      {item && m && <ItemEditor menu={m} item={item} onClose={() => setItem(null)} onSaved={() => { setItem(null); reload(); }} />}
    </div>
  );
}

function EditDialog({ edit, onClose, onSaved }: { edit: Edit; onClose: () => void; onSaved: () => void }) {
  const [row, setRow] = useState<Row>(edit.row);
  const [busy, run] = useAction();
  const submit = (e: FormEvent) => { e.preventDefault(); run(async () => { await save(edit.table, row); onSaved(); }, 'บันทึกแล้ว'); };
  const del = async () => (await confirmDialog({ title: `ลบ ${row.name}`, message: 'ลบแล้วกู้คืนไม่ได้', okText: 'ลบ', danger: true })) && run(async () => { await remove(edit.table, row.id); onSaved(); }, 'ลบแล้ว');
  return (
    <Modal title={edit.title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {edit.fields.map(([k, label, type]) => type === 'checkbox' ? (
          <label key={k} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-6" checked={!!row[k]} onChange={(e) => setRow({ ...row, [k]: e.target.checked })} />{label}</label>
        ) : (
          <label key={k} className="label">{label}
            <input className="input" type={type} step="any" required value={row[k]} onChange={(e) => setRow({ ...row, [k]: type === 'number' && e.target.value !== '' ? +e.target.value : e.target.value })} />
          </label>
        ))}
        <button className="btn btn-main w-full" disabled={busy}>บันทึก</button>
        {row.id && <button type="button" className="btn btn-bad w-full" disabled={busy} onClick={del}>ลบ</button>}
      </form>
    </Modal>
  );
}

function ItemEditor({ menu, item, onClose, onSaved }: { menu: Menu; item: Partial<MenuItem>; onClose: () => void; onSaved: () => void }) {
  const [row, setRow] = useState<Row>(item);
  const [groups, setGroups] = useState(() => menu.links.filter((l) => l.menu_item_id === item.id).map((l) => l.group_id));
  const [busy, run] = useAction();
  const set = (k: string, v: unknown) => setRow((r) => ({ ...r, [k]: v }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      let id = row.id as number | undefined;
      if (id) await save('menu_items', row);
      else id = (await insert<{ id: number }>('menu_items', row)).id;
      await setItemGroups(id!, groups);
      onSaved();
    }, 'บันทึกแล้ว');
  };
  const field = (k: string, label: string, extra: object = {}) => (
    <label className="label">{label}<input className="input" value={row[k] ?? ''} onChange={(e) => set(k, e.target.value)} {...extra} /></label>
  );
  const check = (k: string, label: string) => (
    <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-6" checked={!!row[k]} onChange={(e) => set(k, e.target.checked)} />{label}</label>
  );
  return (
    <Modal title={item.id ? 'แก้เมนู' : 'เพิ่มเมนู'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {field('name', 'ชื่อเมนู', { required: true })}
        {field('name_en', 'ชื่อภาษาอังกฤษ')}
        {field('description', 'คำอธิบาย')}
        {field('price', 'ราคา', { type: 'number', min: 0, step: 'any', required: true })}
        <label className="label">หมวด
          <select className="input" value={row.category_id ?? ''} onChange={(e) => set('category_id', e.target.value ? +e.target.value : null)}>
            <option value="">ไม่ระบุ</option>
            {menu.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        {field('sort_order', 'ลำดับ', { type: 'number' })}
        <label className="label">รูปเมนู
          <input className="input py-2" type="file" accept="image/*" disabled={busy}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) run(async () => set('image_url', await uploadImage(f))); }} />
        </label>
        {row.image_url && <div><img src={row.image_url} alt="" className="max-h-40 rounded-xl" /><button type="button" className="btn mt-1" onClick={() => set('image_url', null)}>เอารูปออก</button></div>}
        {check('has_spice_level', 'ให้เลือกระดับความเผ็ด')}
        {check('is_available', 'มีขาย (ไม่หมด)')}
        {check('active', 'แสดงในเมนู')}
        <fieldset><legend className="font-semibold">ตัวเลือกที่ใช้กับเมนูนี้</legend>
          {menu.groups.map((g) => (
            <label key={g.id} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-6" checked={groups.includes(g.id)}
                onChange={(e) => setGroups(e.target.checked ? [...groups, g.id] : groups.filter((x) => x !== g.id))} />{g.name}
            </label>
          ))}
        </fieldset>
        <button className="btn btn-main w-full" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
      </form>
    </Modal>
  );
}
