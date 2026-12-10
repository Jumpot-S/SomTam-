import { useEffect, useState, type ReactNode } from 'react';
import { thaiError } from '../lib/errors';

// ── Toast ──
type Toast = { id: number; text: string; bad: boolean };
let push: (t: Toast) => void = () => {};
export const toast = (text: string, bad = false) => push({ id: Date.now() + Math.random(), text, bad });
export const toastError = (e: unknown) => toast(thaiError(e), true);
export function Toasts() {
  const [list, set] = useState<Toast[]>([]);
  useEffect(() => {
    push = (t) => { set((l) => [...l, t]); setTimeout(() => set((l) => l.filter((x) => x.id !== t.id)), 3500); };
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
      {list.map((t) => <div key={t.id} className={`rounded-xl px-4 py-3 text-white shadow-lg ${t.bad ? 'bg-red-700' : 'bg-papaya'}`}>{t.text}</div>)}
    </div>
  );
}

/** ครอบ async action: กันกดซ้ำ + แจ้ง error ภาษาไทย */
export function useAction() {
  const [busy, set] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    if (busy) return false;
    set(true);
    try { await fn(); if (ok) toast(ok); return true; } catch (e) { toastError(e); return false; } finally { set(false); }
  };
  return [busy, run] as const;
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}
        className={`max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-4 sm:rounded-3xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-md'}`}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{title}</h2>
          <button className="btn no-print" onClick={onClose}>ปิด</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function State({ query, empty, children }: {
  query: { isLoading: boolean; error: unknown; refetch: () => unknown }; empty?: string | false; children: ReactNode;
}) {
  if (query.isLoading) return <p className="p-8 text-center text-stone-500">กำลังโหลด…</p>;
  if (query.error)
    return (
      <div className="p-8 text-center">
        <p className="mb-3 text-red-700">{thaiError(query.error)}</p>
        <button className="btn" onClick={() => query.refetch()}>ลองใหม่</button>
      </div>
    );
  if (empty) return <p className="p-8 text-center text-stone-500">{empty}</p>;
  return <>{children}</>;
}
