import { useEffect, useState, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';

/** ฟัง Realtime แล้วสั่ง refetch (query ยังตั้ง refetchInterval เป็นทางสำรอง) */
export function useRealtime(tables: string[], keys: string[]) {
  const qc = useQueryClient();
  const [live, setLive] = useState(false);
  useEffect(() => {
    const refresh = () => keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    const ch = supabase.channel(`rt-${keys.join('-')}-${Math.random().toString(36).slice(2)}`);
    tables.forEach((table) => ch.on('postgres_changes', { event: '*', schema: 'public', table }, refresh));
    ch.subscribe((s) => { setLive(s === 'SUBSCRIBED'); if (s === 'SUBSCRIBED') refresh(); });
    return () => { supabase.removeChannel(ch); };
  }, [qc, tables.join(), keys.join()]);
  return live;
}

let audio: AudioContext | null = null;
window.addEventListener('pointerdown', () => { audio ??= new AudioContext(); audio.resume(); });
export function beep(times = 2) {
  if (!audio) return;
  for (let i = 0; i < times; i++) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.3;
    o.frequency.value = 880; g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.25);
  }
}

/** ส่งเสียงเมื่อมี id ใหม่ (ไม่ดังตอนโหลดครั้งแรก) */
export function useBeepOnNew(ids: (string | number)[] | undefined) {
  const [seen] = useState(() => ({ set: null as Set<string | number> | null }));
  useEffect(() => {
    if (!ids) return;
    if (seen.set && ids.some((i) => !seen.set!.has(i))) beep(3);
    seen.set = new Set(ids);
  }, [ids?.join()]);
}

export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    const get = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* เครื่องไม่รองรับ */ } };
    get();
    document.addEventListener('visibilitychange', get);
    return () => { document.removeEventListener('visibilitychange', get); lock?.release(); };
  }, []);
}

const onOnline = (cb: () => void) => {
  window.addEventListener('online', cb); window.addEventListener('offline', cb);
  return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); };
};
export const useOnline = () => useSyncExternalStore(onOnline, () => navigator.onLine);

export const store = {
  get<T>(k: string, d: T): T { try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
