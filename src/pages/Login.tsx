import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import InstallButton from '../components/InstallButton';
import { useAction } from '../components/ui';
import { signIn, signOut, useMe } from '../services/auth';

export default function Login() {
  const me = useMe();
  const [busy, run] = useAction();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  if (me && typeof me === 'object' && 'role' in me) return <Navigate to={me.role === 'kitchen' ? '/kitchen' : '/pos'} replace />;
  const submit = (e: FormEvent) => { e.preventDefault(); run(() => signIn(email, password)); };
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-5">
      <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="mx-auto w-24 rounded-3xl" />
      <h1 className="text-center text-2xl font-bold text-chili">POS ร้านส้มตำ</h1>
      {me === 'denied' && (
        <div className="card text-center text-red-700">
          บัญชีนี้ยังไม่มีสิทธิ์ใช้งาน <button className="btn mt-2" onClick={() => signOut()}>ออกจากระบบ</button>
        </div>
      )}
      {me && typeof me === 'object' && 'error' in me && <p className="card text-center text-red-700">{me.error}</p>}
      <form onSubmit={submit} className="space-y-3">
        <input className="input" type="text" required autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="ชื่อผู้ใช้ หรือ อีเมล" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input" type="password" required autoComplete="current-password" placeholder="รหัสผ่าน" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="btn btn-main w-full" disabled={busy}>{busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}</button>
      </form>
      <InstallButton />
    </main>
  );
}
