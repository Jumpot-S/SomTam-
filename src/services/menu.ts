import { q, supabase } from '../lib/supabase';
import type { Menu } from '../types';

export async function fetchMenu(): Promise<Menu> {
  const sorted = (t: string) => supabase.from(t).select('*').order('sort_order').order('id');
  const [categories, items, groups, options, links] = await Promise.all([
    q<Menu['categories']>(sorted('categories')),
    q<Menu['items']>(sorted('menu_items')),
    q<Menu['groups']>(sorted('option_groups')),
    q<Menu['options']>(sorted('options')),
    q<Menu['links']>(supabase.from('menu_item_option_groups').select('*')),
  ]);
  // เรียงตามลำดับหมวด แล้วตามลำดับเมนูในหมวด
  const rank = new Map(categories.map((c, i) => [c.id, i]));
  items.sort((a, b) => (rank.get(a.category_id!) ?? 999) - (rank.get(b.category_id!) ?? 999));
  return { categories, items, groups, options, links };
}
