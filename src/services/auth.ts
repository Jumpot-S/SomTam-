import { useEffect, useState } from 'react';
import { q, supabase } from '../lib/supabase';
import { thaiError } from '../lib/errors';
import type { Role } from '../types';

export interface Me { name: string; role: Role }
/** พนักงานใช้ชื่อผู้ใช้ — Supabase ต้องการอีเมล จึงเติมโดเมนภายในให้ (ไม่มีการส่งเมล) */
export const STAFF_DOMAIN = '@staff.local';
export async function signIn(login: string, password: string) {
  const id = login.trim().toLowerCase();
  const email = id.includes('@') ? id : id + STAFF_DOMAIN;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}
export const signOut = () => supabase.auth.signOut();

/** undefined = กำลังโหลด, null = ยังไม่ล็อกอิน, 'denied' = ไม่มีใน staff_profiles */
export function useMe() {
  const [me, setMe] = useState<Me | null | 'denied' | { error: string } | undefined>(undefined);
  useEffect(() => {
    const load = async (uid?: string) => {
      if (!uid) return setMe(null);
      try {
        const rows = await q<{ display_name: string; role: Role; active: boolean }[]>(
          supabase.from('staff_profiles').select('display_name, role, active').eq('user_id', uid));
        setMe(rows[0]?.active ? { name: rows[0].display_name, role: rows[0].role } : 'denied');
      } catch (e) { setMe({ error: thaiError(e) }); }
    };
    supabase.auth.getSession().then(({ data }) => load(data.session?.user.id));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { setTimeout(() => load(s?.user.id), 0); });
    return () => data.subscription.unsubscribe();
  }, []);
  return me;
}
