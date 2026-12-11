-- โปรเจกต์ Supabase ใหม่ไม่ให้สิทธิ์ตารางอัตโนมัติ (ไม่มีไฟล์นี้ = 403 permission denied)
-- RLS ใน schema.sql ยังคุมว่าใครเห็น/แก้แถวไหนได้ — รันซ้ำได้
grant usage on schema public to anon, authenticated;

-- ลูกค้า (ไม่ล็อกอิน): อ่านเมนูอย่างเดียว
grant select on public.categories, public.menu_items, public.option_groups, public.options,
  public.menu_item_option_groups to anon, authenticated;

-- เจ้าของจัดการ (RLS: is_owner)
grant insert, update, delete on public.categories, public.menu_items, public.option_groups, public.options,
  public.menu_item_option_groups, public.dining_tables, public.staff_profiles to authenticated;
grant select on public.dining_tables, public.staff_profiles to authenticated;
grant select, update on public.shop_settings to authenticated;

-- งานหน้าร้าน: อ่าน + แก้เฉพาะคอลัมน์สถานะ (การสร้างทำผ่านฟังก์ชันเท่านั้น)
grant select on public.table_sessions, public.orders, public.order_items, public.service_requests, public.bills to authenticated;
grant update (guest_count) on public.table_sessions to authenticated;
grant update (status) on public.orders to authenticated;
grant update (status, note) on public.order_items to authenticated;
grant update (status) on public.service_requests to authenticated;

-- รายงาน
grant select on public.daily_summary, public.monthly_summary, public.monthly_menu_summary,
  public.monthly_hour_summary, public.purge_log to authenticated;
