import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const configured = Boolean(url && key);
export const supabase = createClient(url || 'http://localhost', key || 'missing');

type Result<T> = PromiseLike<{ data: unknown; error: { message: string; code?: string } | null; _t?: T }>;
/** โยน error ออกมาให้ TanStack Query / toast จัดการที่เดียว */
export async function q<T>(p: Result<T>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.code === '23505' ? 'DUPLICATE' : error.message);
  return data as T;
}
