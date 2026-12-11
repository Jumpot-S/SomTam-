import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { State, useAction } from '../../components/ui';
import { thaiError } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { addStaff, deleteStaff, getLogins, getStaff, setStaffPassword, updateStaff, type Staff } from '../../services/owner';
import type { Role } from '../../types';
import { confirmDialog, promptDialog } from '../../components/Dialog';

const ROLES: [Role, string][] = [['owner', 'เจ้าของ'], ['cashier', 'แคชเชียร์'], ['kitchen', 'ครัว']];
const EMPTY = { username: '', password: '', name: '', role: 'cashier' as Role };

export default function StaffPage() {
  const qc = useQueryClient();
  const staff = useQuery({ queryKey: ['staff'], queryFn: getStaff });
  const logins = useQuery({ queryKey: ['logins'], queryFn: getLogins, retry: false });
  const uid = useQuery({ queryKey: ['uid'], queryFn: async () => (await supabase.auth.getUser()).data.user?.id ?? '' });
  const [form, setForm] = useState(EMPTY);
  const [busy, run] = useAction();
  const done = () => Promise.all([qc.invalidateQueries({ queryKey: ['staff'] }), qc.invalidateQueries({ queryKey: ['logins'] })]);
  const set = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => { await addStaff(form.username, form.password, form.name, form.role); setForm(EMPTY); await done(); }, 'เพิ่มพนักงานแล้ว');
  };
  const patch = (s: Staff, p: Partial<Staff>) => run(async () => { await updateStaff(s.user_id, p); await done(); }, 'บันทึกแล้ว');
  const newPassword = async (s: Staff) => {
    const pw = await promptDialog({ title: 'ตั้งรหัสผ่านใหม่', message: `ของ ${s.display_name}`, okText: 'บันทึก',
      input: { password: true, minLength: 6, placeholder: '6 ตัวขึ้นไป' } });
    if (pw) run(() => setStaffPassword(s.user_id, pw), 'ตั้งรหัสใหม่แล้ว');
  };
  const del = async (s: Staff) =>
    (await confirmDialog({ title: 'ลบบัญชีพนักงาน', message: `${s.display_name} จะเข้าสู่ระบบไม่ได้อีก`, okText: 'ลบบัญชี', danger: true })) && run(async () => { await deleteStaff(s.user_id); await done(); }, 'ลบแล้ว');

  return (
    <div className="space-y-3">
      <form onSubmit={submit} autoComplete="off" className="card grid gap-2 md:grid-cols-2 lg:grid-cols-5">
        <input className="input" required placeholder="ชื่อผู้ใช้ เช่น noi" pattern="[a-zA-Z0-9._\-]{3,30}" title="a-z 0-9 . _ - ยาว 3-30 ตัว"
          autoCapitalize="none" autoComplete="off" value={form.username} onChange={(e) => set('username', e.target.value)} />
        <input className="input" required minLength={6} type="password" autoComplete="new-password" placeholder="รหัสผ่าน (6 ตัวขึ้นไป)"
          value={form.password} onChange={(e) => set('password', e.target.value)} />
        <input className="input" required placeholder="ชื่อที่แสดง" value={form.name} onChange={(e) => set('name', e.target.value)} />
        <select className="input" aria-label="บทบาท" value={form.role} onChange={(e) => set('role', e.target.value)}>
          {ROLES.map(([r, t]) => <option key={r} value={r}>{t}</option>)}
        </select>
        <button className="btn btn-main" disabled={busy}>{busy ? 'กำลังบันทึก…' : '+ เพิ่มพนักงาน'}</button>
      </form>
      {logins.error && <p className="card text-red-700">{thaiError(logins.error)}</p>}
      <State query={staff}>
        {staff.data?.map((s) => (
          <div key={s.user_id} className="card flex flex-wrap items-center gap-2 !p-3">
            <div className="min-w-40 flex-1">
              <b>{s.display_name}</b>
              <p className="text-sm text-stone-500">{logins.data?.[s.user_id]}</p>
            </div>
            {/* ห้ามลดสิทธิ์/ปิด/ลบบัญชีตัวเอง กันร้านไม่เหลือเจ้าของ */}
            <select className="input !w-auto" value={s.role} disabled={busy || s.user_id === uid.data} onChange={(e) => patch(s, { role: e.target.value as Role })}>
              {ROLES.map(([r, t]) => <option key={r} value={r}>{t}</option>)}
            </select>
            <button className="btn" disabled={busy || s.user_id === uid.data} onClick={() => patch(s, { active: !s.active })}>{s.active ? 'ใช้งานอยู่' : 'ปิดใช้งาน'}</button>
            <button className="btn" disabled={busy} onClick={() => newPassword(s)}>ตั้งรหัสใหม่</button>
            {s.user_id !== uid.data && <button className="btn btn-bad" disabled={busy} onClick={() => del(s)}>ลบ</button>}
          </div>
        ))}
      </State>
    </div>
  );
}
