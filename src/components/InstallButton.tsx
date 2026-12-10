import { useState, useSyncExternalStore } from 'react';
import { Modal } from './ui';

interface PromptEvent extends Event { prompt: () => Promise<void> }
let deferred: PromptEvent | null = null;
const subs = new Set<() => void>();
const set = (e: PromptEvent | null) => { deferred = e; subs.forEach((f) => f()); };
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); set(e as PromptEvent); });
window.addEventListener('appinstalled', () => set(null));

/** ปุ่มติดตั้งแอป: Chrome/Edge ติดตั้งได้ทันที, เบราว์เซอร์อื่นแสดงวิธีติดตั้ง */
export default function InstallButton({ className = '' }: { className?: string }) {
  const event = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => deferred);
  const [help, setHelp] = useState(false);
  if (window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone) return null;
  const click = async () => { if (!event) return setHelp(true); await event.prompt(); set(null); };
  return (
    <>
      <button className={`btn ${className}`} onClick={click}>ติดตั้งแอป</button>
      {help && (
        <Modal title="วิธีติดตั้งแอป" onClose={() => setHelp(false)}>
          <ul className="space-y-3 text-stone-800">
            <li><b>iPhone / iPad (Safari):</b> กดปุ่มแชร์ → “เพิ่มไปยังหน้าจอโฮม”</li>
            <li><b>Android (Chrome):</b> เมนู ⋮ → “ติดตั้งแอป” หรือ “เพิ่มลงในหน้าจอหลัก”</li>
            <li><b>Windows / Mac (Chrome, Edge):</b> กดไอคอนติดตั้งที่ช่อง URL หรือเมนู ⋮ → “ติดตั้ง”</li>
            <li><b>Mac (Safari):</b> เมนู File → “Add to Dock”</li>
          </ul>
        </Modal>
      )}
    </>
  );
}
