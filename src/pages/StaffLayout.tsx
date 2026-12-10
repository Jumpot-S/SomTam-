import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import InstallButton from '../components/InstallButton';
import ClosingBanner from '../components/ClosingBanner';
import { signOut, useMe } from '../services/auth';
import type { Role } from '../types';

const NAV: [string, string, Role[]][] = [
  ['/pos', 'ขายหน้าร้าน', ['owner', 'cashier']],
  ['/bills', 'บิล', ['owner', 'cashier']],
  ['/kitchen', 'ครัว', ['owner', 'cashier', 'kitchen']],
  ['/owner', 'ยอดขาย', ['owner']],
  ['/owner/history', 'รายเดือน', ['owner']],
  ['/owner/menu', 'เมนู', ['owner']],
  ['/owner/tables', 'โต๊ะ/QR', ['owner']],
  ['/owner/staff', 'พนักงาน', ['owner']],
  ['/owner/settings', 'ตั้งค่า', ['owner']],
];

export default function StaffLayout() {
  const me = useMe();
  const { pathname } = useLocation();
  if (me === undefined) return <p className="p-10 text-center">กำลังโหลด…</p>;
  if (me === null || me === 'denied' || me === 'error') return <Navigate to="/login" replace />;
  const allowed = NAV.filter((n) => n[2].includes(me.role));
  if (!allowed.some((n) => n[0] === pathname)) return <Navigate to={allowed[0][0]} replace />;
  return (
    <>
      <nav className="no-print flex gap-2 overflow-x-auto border-b bg-white p-2">
        {allowed.map(([to, label]) => (
          <NavLink key={to} to={to} end className={({ isActive }) => `btn shrink-0 ${isActive ? 'btn-on' : ''}`}>{label}</NavLink>
        ))}
        <span className="ml-auto flex shrink-0 items-center gap-2">
          <span className="hidden text-sm text-stone-500 md:inline">{me.name}</span>
          <InstallButton />
          <button className="btn" onClick={() => signOut()}>ออก</button>
        </span>
      </nav>
      {me.role === 'owner' && <ClosingBanner />}
      <main className="mx-auto max-w-7xl p-3 lg:p-5"><Outlet context={me} /></main>
    </>
  );
}
