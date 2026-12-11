import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Toasts } from './components/ui';
import { useOnline } from './lib/hooks';
import { configured } from './lib/supabase';
import Setup from './pages/Setup';
import { DialogHost } from './components/Dialog';

// แยก chunk: หน้าลูกค้าไม่ต้องโหลดโค้ดฝั่งพนักงาน
const Customer = lazy(() => import('./pages/Customer'));
const Login = lazy(() => import('./pages/Login'));
const StaffLayout = lazy(() => import('./pages/StaffLayout'));
const Pos = lazy(() => import('./pages/Pos'));
const Bills = lazy(() => import('./pages/Bills'));
const Kitchen = lazy(() => import('./pages/Kitchen'));
const Dashboard = lazy(() => import('./pages/owner/Dashboard'));
const History = lazy(() => import('./pages/owner/History'));
const ManageMenu = lazy(() => import('./pages/owner/ManageMenu'));
const Tables = lazy(() => import('./pages/owner/Tables'));
const StaffPage = lazy(() => import('./pages/owner/Staff'));
const Settings = lazy(() => import('./pages/owner/Settings'));

export default function App() {
  const online = useOnline();
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();
  return (
    <>
      {!online && <div className="bg-red-700 p-2 text-center font-semibold text-white">ออฟไลน์ — สั่งอาหารไม่ได้ชั่วคราว</div>}
      {needRefresh && (
        <div className="flex items-center justify-center gap-3 bg-stone-900 p-2 text-white">
          มีเวอร์ชันใหม่ <button className="btn text-stone-900" onClick={() => updateServiceWorker(true)}>อัปเดต</button>
        </div>
      )}
      <Toasts />
      <DialogHost />
      {!configured ? <Setup /> : (
        <HashRouter>
          <Suspense fallback={<p className="p-10 text-center text-stone-500">กำลังโหลด…</p>}>
            <Routes>
              <Route path="/t/:token" element={<Customer />} />
              <Route path="/login" element={<Login />} />
              <Route element={<StaffLayout />}>
                <Route path="/pos" element={<Pos />} />
                <Route path="/bills" element={<Bills />} />
                <Route path="/kitchen" element={<Kitchen />} />
                <Route path="/owner" element={<Dashboard />} />
                <Route path="/owner/history" element={<History />} />
                <Route path="/owner/menu" element={<ManageMenu />} />
                <Route path="/owner/tables" element={<Tables />} />
                <Route path="/owner/staff" element={<StaffPage />} />
                <Route path="/owner/settings" element={<Settings />} />
              </Route>
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </Suspense>
        </HashRouter>
      )}
    </>
  );
}
