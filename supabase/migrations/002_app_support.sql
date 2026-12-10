-- รันต่อจาก schema.sql (ครั้งเดียว)

-- 1) ที่เก็บรูปเมนู: ทุกคนดูได้ (public bucket) / เจ้าของร้านอัปโหลด-แก้-ลบ
insert into storage.buckets (id, name, public) values ('menu','menu',true)
on conflict (id) do update set public = true;
create policy menu_img_read   on storage.objects for select to authenticated using (bucket_id = 'menu' and public.is_owner());
create policy menu_img_insert on storage.objects for insert to authenticated with check (bucket_id = 'menu' and public.is_owner());
create policy menu_img_update on storage.objects for update to authenticated using (bucket_id = 'menu' and public.is_owner());
create policy menu_img_delete on storage.objects for delete to authenticated using (bucket_id = 'menu' and public.is_owner());

-- 2) ปิดโต๊ะที่เปิดผิด / ยกเลิกทุกรายการแล้ว (schema เดิมคิดเงิน 0 บาทไม่ได้ โต๊ะจะค้าง)
create or replace function public.cancel_session(p_session_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(my_role(), '') not in ('owner','cashier') then raise exception 'FORBIDDEN'; end if;
  perform 1 from table_sessions where id = p_session_id and status = 'open' for update;
  if not found then raise exception 'SESSION_NOT_OPEN'; end if;
  if exists (select 1 from orders o join order_items i on i.order_id = o.id
             where o.session_id = p_session_id and o.status <> 'cancelled' and i.status = 'active') then
    raise exception 'HAS_ITEMS';
  end if;
  update orders set status = 'cancelled' where session_id = p_session_id;
  update service_requests set status = 'done' where session_id = p_session_id;
  update table_sessions set status = 'cancelled', closed_at = now() where id = p_session_id;
end $$;
revoke execute on function public.cancel_session(uuid) from public, anon;
grant execute on function public.cancel_session(uuid) to authenticated;

-- 3) ยกเลิกรายการที่เสิร์ฟแล้ว ทำได้เฉพาะเจ้าของร้าน (บังคับที่ฐานข้อมูล)
create or replace function public._guard_served_cancel() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' and auth.uid() is not null and not is_owner()
     and exists (select 1 from orders where id = old.order_id and status = 'served') then
    raise exception 'OWNER_ONLY';
  end if;
  return new;
end $$;
create trigger guard_served_cancel before update on public.order_items
  for each row execute function public._guard_served_cancel();

-- 4) กันปิดยอดข้ามลำดับ: ปิดเดือนหลังก่อนเดือนหน้า ยอดของเดือนก่อนจะถูกลบ/เป็นศูนย์
create or replace function public._guard_month_order() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from monthly_summary where month > new.month and purged_at is not null) then
    raise exception 'MONTH_CLOSED';
  end if;
  if exists (select 1 from table_sessions where status <> 'open'
             and bkk_date(coalesce(closed_at, opened_at)) < new.month) then
    raise exception 'EARLIER_MONTH_OPEN';
  end if;
  return new;
end $$;
create trigger guard_month_order before insert on public.monthly_summary
  for each row execute function public._guard_month_order();
revoke execute on function public._guard_served_cancel(), public._guard_month_order() from public, anon, authenticated;
