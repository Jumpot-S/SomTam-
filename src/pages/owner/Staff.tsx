import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { State, useAction } from '../../components/ui';
import { addStaff, getStaff, updateStaff, type Staff } from '../../services/owner';
import type { Role } from '../../types';
import { supabase } from '../../lib/supabase';

const ROLES: [Role, string][] = [['owner', 'เจ้าของ'], ['cashier', 'แคชเชียร์'], ['kitchen', 'ครัว']];

export default function StaffPage() {
  const qc = useQueryClient();
  const staff = useQuery({ queryKey: ['staff'], queryFn: getStaff });
  const uid = useQuery({ queryKey: ['uid'], queryFn: async () => (await supabase.auth.getUser()).data.user?.id ?? '' });
  const [form, setForm] = useState({ email: '', name: '', role: 'cashier' as Role });
  const [busy, run] = useAction();
  const done = () => qc.invalidateQueries({ queryKey: ['staff'] });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => { await addStaff(form.email, form.name, form.role); setForm({ ...form, email: '', name: '' }); await done(); }, 'เพิ่มพนักงานแล้ว');
  };
  const patch = (s: Staff, p: Partial<Staff>) => run(async () => { await updateStaff(s.user_id, p); await done(); }, 'บันทึกแล้ว');
  return (
    <div className="space-y-3">
      <form onSubmit={submit} className="card grid gap-2 md:grid-cols-4">
        <p className="text-sm text-stone-600 md:col-span-4">สร้างบัญชีใน Supabase → Authentication → Users → Add user ก่อน แล้วจึงเพิ่มอีเมลที่นี่</p>
        <input className="input" type="email" required placeholder="อีเมล" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input className="input" required placeholder="ชื่อที่แสดง" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
          {ROLES.map(([r, t]) => <option key={r} value={r}>{t}</option>)}
        </select>
        <button className="btn btn-main" disabled={busy}>เพิ่ม</button>
      </form>
      <State query={staff}>
        {staff.data?.map((s) => (
          <div key={s.user_id} className="card flex flex-wrap items-center gap-2 !p-3">
            <b className="flex-1">{s.display_name}</b>
            {/* ห้ามลดสิทธิ์/ปิดบัญชีตัวเอง กันร้านไม่เหลือเจ้าของ */}
            <select className="input !w-auto" value={s.role} disabled={busy || s.user_id === uid.data} onChange={(e) => patch(s, { role: e.target.value as Role })}>
              {ROLES.map(([r, t]) => <option key={r} value={r}>{t}</option>)}
            </select>
            <button className="btn" disabled={busy || s.user_id === uid.data} onClick={() => patch(s, { active: !s.active })}>{s.active ? 'ใช้งานอยู่' : 'ปิดใช้งาน'}</button>
          </div>
        ))}
      </State>
    </div>
  );
}
