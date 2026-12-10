-- ============ PART 1: FOUNDATION ============

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_cron;
create table public.shop_settings (
  id int primary key default 1 check (id = 1),
  shop_name text not null default 'ร้านส้มตำ',
  address text,
  phone text,
  tax_id text,
  promptpay_id text,
  receipt_footer text default 'ขอบคุณที่อุดหนุนค่ะ',
  service_charge_pct numeric(5,2) not null default 0,
  vat_mode text not null default 'none'
                     check (vat_mode in ('none','included','excluded')),
  require_order_accept boolean not null default true,
  purge_grace_days int not null default 0 check (purge_grace_days between 0 and 15),
  updated_at timestamptz not null default now()
);
insert into public.shop_settings (id) values (1);
create table public.staff_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  role text not null check (role in ('owner','cashier','kitchen')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from staff_profiles where user_id = auth.uid() and active
$$;
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff_profiles where user_id = auth.uid() and active)
$$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff_profiles
                 where user_id = auth.uid() and active and role = 'owner')
$$;

create or replace function public.bkk_date(ts timestamptz) returns date
language sql stable as $$ select (ts at time zone 'Asia/Bangkok')::date $$;
-- ============ PART 2: MENU ============
create table public.categories (
  id bigint generated always as identity primary key,
  name text not null,
  sort_order int not null default 0,
  active boolean not null default true
);
create table public.menu_items (
  id bigint generated always as identity primary key,
  category_id bigint references public.categories(id) on delete set null,
  name text not null,
  name_en text,
  description text,
  price numeric(10,2) not null check (price >= 0),
  image_url text,
  has_spice_level boolean not null default false,
  is_available boolean not null default true,
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.menu_items (category_id);
create table public.option_groups (
  id bigint generated always as identity primary key,
  name text not null,
  min_select int not null default 0,
  max_select int not null default 5,
  sort_order int not null default 0
);
create table public.options (
  id bigint generated always as identity primary key,
  group_id bigint not null references public.option_groups(id) on delete cascade,
  name text not null,
  extra_price numeric(10,2) not null default 0,
  active boolean not null default true,
  sort_order int not null default 0
);
create table public.menu_item_option_groups (
  menu_item_id bigint references public.menu_items(id) on delete cascade,
  group_id bigint references public.option_groups(id) on delete cascade,
  primary key (menu_item_id, group_id)
);
-- ============ PART 3: OPERATIONS ============
create table public.dining_tables (
  id bigint generated always as identity primary key,
  name text not null unique,
  seats int not null default 4,
  qr_token text not null unique
             default encode(extensions.gen_random_bytes(12), 'hex'),
  active boolean not null default true,
  sort_order int not null default 0
);
create table public.table_sessions (
  id uuid primary key default gen_random_uuid(),
  table_id bigint references public.dining_tables(id) on delete set null,
  kind text not null default 'dine_in' check (kind in ('dine_in','takeaway')),
  status text not null default 'open' check (status in
('open','closed','cancelled')),
  guest_count int,
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

create unique index one_open_session_per_table
  on public.table_sessions (table_id) where status = 'open' and table_id is not null;
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.table_sessions(id) on delete cascade,
  table_id bigint references public.dining_tables(id) on delete set null,
  order_no int not null,
  source text not null check (source in ('qr','staff')),
  status text not null default 'pending'
             check (status in ('pending','accepted','cooking','served','cancelled')),
  note text,
  created_at timestamptz not null default now()
);
create index on public.orders (session_id);
create index on public.orders (status, created_at);
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id bigint references public.menu_items(id) on delete set null,
  name_snapshot text not null,
  unit_price numeric(10,2) not null,
  options_snapshot jsonb not null default '[]',
  options_price numeric(10,2) not null default 0,
  spice_level int check (spice_level between 0 and 10),
  qty int not null check (qty between 1 and 50),
  line_total numeric(10,2) not null,
  status text not null default 'active' check (status in
('active','cancelled')),
  note text
);
create index on public.order_items (order_id);
create table public.service_requests (
  id bigint generated always as identity primary key,
  table_id bigint references public.dining_tables(id) on delete cascade,
  session_id uuid references public.table_sessions(id) on delete cascade,
  type text not null check (type in ('call_staff','request_bill','water','ice')),
  status text not null default 'open' check (status in ('open','done')),
  created_at timestamptz not null default now()
);
create table public.bills (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.table_sessions(id) on delete cascade,
  bill_no text not null unique,
  table_name text,
  kind text not null default 'dine_in',
  guest_count int,
  items jsonb not null default '[]',
  subtotal numeric(10,2) not null,
  discount numeric(10,2) not null default 0,
  service_charge numeric(10,2) not null default 0,
  vat numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  payment_method text not null check (payment_method in
('cash','promptpay','transfer','mixed')),
  cash_amount numeric(10,2) not null default 0,
  transfer_amount numeric(10,2) not null default 0,
  cash_received numeric(10,2),
  change_amount numeric(10,2),
  items_count int not null default 0,
  status text not null default 'paid' check (status in ('paid','void')),
  void_reason text,
  cashier_id uuid references auth.users(id) on delete set null,
  paid_at timestamptz not null default now(),
  biz_date date not null default ((now() at time zone 'Asia/Bangkok')::date)
);
create index on public.bills (biz_date);
create table public.daily_counters (
  biz_date date not null,
  kind text not null,
  last_no int not null default 0,
  primary key (biz_date, kind)
);
-- ============ PART 4: SUMMARIES ============
create table public.daily_summary (
  biz_date date primary key,
  bills_count int not null default 0,
  void_count int not null default 0,
  items_count int not null default 0,
  gross_sales numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  service_charge numeric(12,2) not null default 0,
  vat numeric(12,2) not null default 0,
  net_sales numeric(12,2) not null default 0,
  cash_sales numeric(12,2) not null default 0,
  transfer_sales numeric(12,2) not null default 0,
  dine_in_bills int not null default 0,
  takeaway_bills int not null default 0,
  guests int not null default 0,
  qr_orders int not null default 0,
  updated_at timestamptz not null default now()
);
create table public.monthly_summary (
  month date primary key check (extract(day from month) = 1),
  bills_count int not null default 0,
  void_count int not null default 0,
  items_count int not null default 0,
  gross_sales numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  service_charge numeric(12,2) not null default 0,
  vat numeric(12,2) not null default 0,
  net_sales numeric(12,2) not null default 0,
  cash_sales numeric(12,2) not null default 0,
  transfer_sales numeric(12,2) not null default 0,
  dine_in_bills int not null default 0,
  takeaway_bills int not null default 0,
  guests int not null default 0,
  qr_orders int not null default 0,
  days_open int not null default 0,
  avg_bill numeric(12,2) not null default 0,
  best_day date,
  best_day_sales numeric(12,2),
  closed_at timestamptz,
  purged_at timestamptz
);
create table public.monthly_menu_summary (
  month date not null,
  menu_name text not null,
  category_name text not null default 'อื่นๆ',
  qty int not null,
  sales numeric(12,2) not null,
  primary key (month, menu_name, category_name)
);
create table public.monthly_hour_summary (
  month date not null,
  hour int not null check (hour between 0 and 23),
  bills_count int not null,
  net_sales numeric(12,2) not null,
  primary key (month, hour)
);
create table public.purge_log (
  id bigint generated always as identity primary key,
  month date not null,
  bills_deleted int not null,
  orders_deleted int not null,
  sessions_deleted int not null,
  run_at timestamptz not null default now()
);
-- ============ PART 5: ORDERING FUNCTIONS ============
create or replace function public.next_counter(p_kind text) returns int
language plpgsql security definer set search_path = public as $$
declare v int; d date := bkk_date(now());
begin
  insert into daily_counters (biz_date, kind, last_no) values (d, p_kind, 1)
  on conflict (biz_date, kind) do update set last_no = daily_counters.last_no + 1
  returning last_no into v;
  return v;
end $$;


create or replace function public._insert_order(
  p_session uuid, p_table bigint, p_source text, p_items jsonb, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_order uuid; v_no int; v_status text; it jsonb; m record;
  v_opt_ids bigint[]; v_opts jsonb; v_opt_price numeric; v_qty int; v_lines int := 0;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) =
0 then
    raise exception 'EMPTY_ORDER';
  end if;
  if jsonb_array_length(p_items) > 30 then raise exception 'TOO_MANY_ITEMS'; end if;
  select case when require_order_accept and p_source = 'qr' then 'pending' else 'accepted'
end
    into v_status from shop_settings where id = 1;
  v_no := next_counter('order');
  insert into orders (session_id, table_id, order_no, source, status, note)
  values (p_session, p_table, v_no, p_source, v_status, left(p_note, 200))
  returning id into v_order;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into m from menu_items
     where id = (it->>'menu_item_id')::bigint and active and is_available;
    if not found then raise exception 'ITEM_UNAVAILABLE:%', it->>'menu_item_id'; end if;
    v_qty := coalesce((it->>'qty')::int, 1);
    if v_qty < 1 or v_qty > 50 then raise exception 'BAD_QTY'; end if;
    select coalesce(array_agg(x::bigint), '{}') into v_opt_ids
      from jsonb_array_elements_text(coalesce(it->'option_ids', '[]'::jsonb)) x;

    select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'price',
o.extra_price)
                              order by o.sort_order), '[]'),
           coalesce(sum(o.extra_price), 0)
      into v_opts, v_opt_price
      from options o
      join menu_item_option_groups mg on mg.group_id = o.group_id and mg.menu_item_id =
m.id
     where o.id = any(v_opt_ids) and o.active;
    insert into order_items (order_id, menu_item_id, name_snapshot, unit_price,
options_snapshot,
                             options_price, spice_level, qty, line_total, note)
    values (v_order, m.id, m.name, m.price, v_opts, v_opt_price,
            case when m.has_spice_level
                 then least(greatest(coalesce((it->>'spice_level')::int, 0), 0), 10) end,
            v_qty, (m.price + v_opt_price) * v_qty, left(it->>'note', 100));
    v_lines := v_lines + 1;
  end loop;
  return jsonb_build_object('order_id', v_order, 'order_no', v_no,
                            'status', v_status, 'lines', v_lines);
end $$;

create or replace function public.place_order(p_token text, p_items jsonb, p_note text
default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t record; s uuid; recent int;
begin
  select * into t from dining_tables where qr_token = p_token and active;
  if not found then raise exception 'INVALID_TABLE'; end if;
  insert into table_sessions (table_id, kind) values (t.id, 'dine_in')
    on conflict (table_id) where status = 'open' and table_id is not null do nothing;
  select id into s from table_sessions where table_id = t.id and status = 'open';
  select count(*) into recent from orders
   where session_id = s and source = 'qr' and created_at > now() - interval '1 minute';
  if recent >= 3 then raise exception 'TOO_FAST'; end if;
  return _insert_order(s, t.id, 'qr', p_items, p_note) || jsonb_build_object('table',
t.name);
end $$;

create or replace function public.get_table_status(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t record; s uuid;
begin
  select * into t from dining_tables where qr_token = p_token and active;
  if not found then raise exception 'INVALID_TABLE'; end if;
  select id into s from table_sessions where table_id = t.id and status = 'open';
  return jsonb_build_object(
    'table', t.name,
    'shop', (select shop_name from shop_settings where id = 1),
    'session_open', s is not null,
    'orders', coalesce((
      select jsonb_agg(jsonb_build_object(
               'order_no', o.order_no, 'status', o.status, 'created_at', o.created_at,
               'items', (select coalesce(jsonb_agg(jsonb_build_object(
                           'name', i.name_snapshot, 'qty', i.qty, 'spice', i.spice_level,
                           'options', i.options_snapshot, 'total', i.line_total,
                           'status', i.status)), '[]')
                         from order_items i where i.order_id = o.id))
             order by o.created_at)
        from orders o where o.session_id = s), '[]'),
    'total', coalesce((
      select sum(i.line_total) from order_items i join orders o on o.id = i.order_id
       where o.session_id = s and o.status <> 'cancelled' and i.status = 'active'), 0));
end $$;

create or replace function public.call_staff(p_token text, p_type text) returns void
language plpgsql security definer set search_path = public as $$
declare t record; s uuid;
begin
  select * into t from dining_tables where qr_token = p_token and active;
  if not found then raise exception 'INVALID_TABLE'; end if;
  if p_type not in ('call_staff','request_bill','water','ice') then raise exception
'BAD_TYPE'; end if;
  if exists (select 1 from service_requests
              where table_id = t.id and type = p_type and status = 'open'
                and created_at > now() - interval '2 minutes') then
    return;
  end if;
  select id into s from table_sessions where table_id = t.id and status = 'open';
  insert into service_requests (table_id, session_id, type) values (t.id, s, p_type);
end $$;

create or replace function public.open_table(p_table_id bigint, p_guests int default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare s uuid;
begin
  if not is_staff() then raise exception 'FORBIDDEN'; end if;
  insert into table_sessions (table_id) values (p_table_id)
    on conflict (table_id) where status = 'open' and table_id is not null do nothing;
  update table_sessions set guest_count = coalesce(p_guests, guest_count)
   where table_id = p_table_id and status = 'open' returning id into s;
  return s;
end $$;

create or replace function public.staff_place_order(
  p_table_id bigint, p_items jsonb, p_note text default null, p_session_id uuid default
null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s uuid;
begin
  if coalesce(my_role(), '') not in ('owner','cashier') then raise exception 'FORBIDDEN';
end if;
  if p_session_id is not null then
    select id into s from table_sessions where id = p_session_id and status = 'open';
    if s is null then raise exception 'SESSION_NOT_OPEN'; end if;
  elsif p_table_id is null then
    insert into table_sessions (kind) values ('takeaway') returning id into s;
  else
    insert into table_sessions (table_id) values (p_table_id)
      on conflict (table_id) where status = 'open' and table_id is not null do nothing;
    select id into s from table_sessions where table_id = p_table_id and status = 'open';
  end if;
  return _insert_order(s, (select table_id from table_sessions where id = s), 'staff',
p_items, p_note)
         || jsonb_build_object('session_id', s);
end $$;

create or replace function public.add_staff_by_email(p_email text, p_name text, p_role
text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not is_owner() then raise exception 'FORBIDDEN'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'USER_NOT_FOUND'; end if;
  insert into staff_profiles (user_id, display_name, role) values (uid, p_name, p_role)
  on conflict (user_id) do update
    set display_name = excluded.display_name, role = excluded.role, active = true;
end $$;
-- ============ PART 6: PAYMENT & DAILY SUMMARY ============
create or replace function public.refresh_daily_summary(p_date date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from monthly_summary
              where month = date_trunc('month', p_date::timestamp)::date
                and purged_at is not null) then
    raise exception 'MONTH_CLOSED';
  end if;
  insert into daily_summary (biz_date, bills_count, void_count, items_count, gross_sales,
discount,
    service_charge, vat, net_sales, cash_sales, transfer_sales, dine_in_bills,
takeaway_bills,
    guests, qr_orders, updated_at)
  select p_date,
    count(*) filter (where status = 'paid'),
    count(*) filter (where status = 'void'),
    coalesce(sum(items_count) filter (where status = 'paid'), 0),
    coalesce(sum(subtotal) filter (where status = 'paid'), 0),
    coalesce(sum(discount) filter (where status = 'paid'), 0),
    coalesce(sum(service_charge) filter (where status = 'paid'), 0),
    coalesce(sum(vat) filter (where status = 'paid'), 0),
    coalesce(sum(total) filter (where status = 'paid'), 0),
    coalesce(sum(cash_amount) filter (where status = 'paid'), 0),
    coalesce(sum(transfer_amount) filter (where status = 'paid'), 0),
    count(*) filter (where status = 'paid' and kind = 'dine_in'),
    count(*) filter (where status = 'paid' and kind = 'takeaway'),
    coalesce(sum(guest_count) filter (where status = 'paid'), 0),
    (select count(*) from orders o
      where o.source = 'qr' and o.status <> 'cancelled'
        and o.created_at >= (p_date::timestamp at time zone 'Asia/Bangkok')
        and o.created_at < ((p_date + 1)::timestamp at time zone 'Asia/Bangkok')),
    now()
  from bills where biz_date = p_date
  on conflict (biz_date) do update set
    bills_count = excluded.bills_count, void_count = excluded.void_count,
    items_count = excluded.items_count, gross_sales = excluded.gross_sales,
    discount = excluded.discount, service_charge = excluded.service_charge,
    vat = excluded.vat, net_sales = excluded.net_sales,
    cash_sales = excluded.cash_sales, transfer_sales = excluded.transfer_sales,
    dine_in_bills = excluded.dine_in_bills, takeaway_bills = excluded.takeaway_bills,
    guests = excluded.guests, qr_orders = excluded.qr_orders,
    updated_at = now();
end $$;
create or replace function public.checkout_session(
  p_session_id uuid, p_discount numeric default 0, p_method text default 'cash',
  p_cash_received numeric default null, p_transfer_amount numeric default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  ss record; st record; v_sub numeric; v_items int; v_sc numeric; v_vat numeric := 0;
  v_total numeric; v_cash numeric; v_tr numeric; v_change numeric; v_no text;
  v_bill uuid; v_table text; v_lines jsonb;
begin
  if coalesce(my_role(), '') not in ('owner','cashier') then raise exception 'FORBIDDEN';
end if;
  select * into ss from table_sessions where id = p_session_id for update;
  if not found or ss.status <> 'open' then raise exception 'SESSION_NOT_OPEN'; end if;
  if exists (select 1 from orders where session_id = p_session_id and status = 'pending')
then
    raise exception 'HAS_PENDING_ORDERS';
  end if;
  select * into st from shop_settings where id = 1;
  select coalesce(sum(i.line_total), 0), coalesce(sum(i.qty), 0) into v_sub, v_items
    from order_items i join orders o on o.id = i.order_id
   where o.session_id = p_session_id and o.status <> 'cancelled' and i.status = 'active';
  if v_sub = 0 then raise exception 'EMPTY_BILL'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'name', i.name_snapshot, 'qty', i.qty,
           'unit_price', i.unit_price + i.options_price,
           'options', i.options_snapshot, 'spice', i.spice_level,
           'total', i.line_total) order by o.created_at), '[]')
    into v_lines
    from order_items i join orders o on o.id = i.order_id
   where o.session_id = p_session_id and o.status <> 'cancelled' and i.status = 'active';
  p_discount := least(greatest(coalesce(p_discount, 0), 0), v_sub);
  v_sc := round((v_sub - p_discount) * st.service_charge_pct / 100, 2);
  v_total := v_sub - p_discount + v_sc;
  if st.vat_mode = 'excluded' then
    v_vat := round(v_total * 0.07, 2); v_total := v_total + v_vat;
  elsif st.vat_mode = 'included' then
    v_vat := round(v_total * 7 / 107, 2);
  end if;
  if p_method = 'cash' then v_cash := v_total; v_tr := 0;
  elsif p_method in ('promptpay','transfer') then v_cash := 0; v_tr := v_total;
  elsif p_method = 'mixed' then
    v_tr := least(greatest(coalesce(p_transfer_amount, 0), 0), v_total);
    v_cash := v_total - v_tr;
  else raise exception 'BAD_METHOD';
  end if;
  if v_cash > 0 then
    if coalesce(p_cash_received, v_cash) < v_cash then raise exception 'CASH_NOT_ENOUGH';
end if;
    v_change := coalesce(p_cash_received, v_cash) - v_cash;
  end if;
  select name into v_table from dining_tables where id = ss.table_id;
  v_no := 'B' || to_char(now() at time zone 'Asia/Bangkok', 'YYMMDD') || '-'
          || lpad(next_counter('bill')::text, 4, '0');
  insert into bills (session_id, bill_no, table_name, kind, guest_count, items, subtotal,
discount,
                     service_charge, vat, total, payment_method, cash_amount,
transfer_amount,
                     cash_received, change_amount, items_count, cashier_id)
  values (p_session_id, v_no, coalesce(v_table, 'กลับบ้าน'), ss.kind, ss.guest_count,
v_lines,
          v_sub, p_discount, v_sc, v_vat, v_total, p_method, v_cash, v_tr,
          case when v_cash > 0 then coalesce(p_cash_received, v_cash) end, v_change,
          v_items, auth.uid())
  returning id into v_bill;
  update orders set status = 'served'
   where session_id = p_session_id and status in ('accepted','cooking');
  update table_sessions set status = 'closed', closed_at = now() where id = p_session_id;
  update service_requests set status = 'done' where session_id = p_session_id and status =
'open';
  perform refresh_daily_summary(bkk_date(now()));
  return jsonb_build_object('bill_id', v_bill, 'bill_no', v_no, 'total', v_total,
'change', v_change);
end $$;
create or replace function public.void_bill(p_bill_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare d date;
begin
  if not is_owner() then raise exception 'FORBIDDEN'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  update bills set status = 'void', void_reason = p_reason
   where id = p_bill_id and status = 'paid'
  returning biz_date into d;
  if d is null then raise exception 'BILL_NOT_FOUND'; end if;
  perform refresh_daily_summary(d);
end $$;
-- ============ PART 7: MONTHLY CLOSE & DASHBOARD ============
create or replace function public.close_month(p_month date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  m_start date := date_trunc('month', p_month::timestamp)::date;
  m_end date := (date_trunc('month', p_month::timestamp) + interval '1 month')::date;
  ts_end timestamptz := (m_end::timestamp at time zone 'Asia/Bangkok');
  grace int; d date; n_bills int; n_orders int; n_sessions int;
begin

  if auth.uid() is not null and not is_owner() then raise exception 'FORBIDDEN'; end if;
  select purge_grace_days into grace from shop_settings where id = 1;
  if bkk_date(now()) < m_end + grace then raise exception 'MONTH_NOT_FINISHED'; end if;
  if exists (select 1 from monthly_summary where month = m_start and purged_at is not
null) then
    return jsonb_build_object('month', m_start, 'status', 'already_closed');
  end if;

  for d in select g::date from generate_series(m_start, m_end - 1, interval '1 day') g
loop
    perform refresh_daily_summary(d);
  end loop;
  delete from daily_summary
   where biz_date >= m_start and biz_date < m_end
     and bills_count = 0 and void_count = 0 and qr_orders = 0;

  delete from monthly_summary where month = m_start;
  insert into monthly_summary (month, bills_count, void_count, items_count, gross_sales,
discount,
    service_charge, vat, net_sales, cash_sales, transfer_sales, dine_in_bills,
takeaway_bills,
    guests, qr_orders, days_open, avg_bill, best_day, best_day_sales, closed_at)
  select m_start,
    coalesce(sum(bills_count), 0), coalesce(sum(void_count), 0),
coalesce(sum(items_count), 0),
    coalesce(sum(gross_sales), 0), coalesce(sum(discount), 0),
coalesce(sum(service_charge), 0),
    coalesce(sum(vat), 0), coalesce(sum(net_sales), 0), coalesce(sum(cash_sales), 0),
    coalesce(sum(transfer_sales), 0), coalesce(sum(dine_in_bills), 0),
    coalesce(sum(takeaway_bills), 0), coalesce(sum(guests), 0), coalesce(sum(qr_orders),
0),
    count(*) filter (where bills_count > 0),
    case when sum(bills_count) > 0 then round(sum(net_sales) / sum(bills_count), 2) else 0
end,
    (array_agg(biz_date order by net_sales desc))[1],
    max(net_sales),
    now()
  from daily_summary where biz_date >= m_start and biz_date < m_end;

  delete from monthly_menu_summary where month = m_start;
  insert into monthly_menu_summary (month, menu_name, category_name, qty, sales)
  select m_start, i.name_snapshot, coalesce(c.name, 'อื่นๆ'), sum(i.qty), sum(i.line_total)
    from bills b
    join orders o on o.session_id = b.session_id and o.status <> 'cancelled'
    join order_items i on i.order_id = o.id and i.status = 'active'
    left join menu_items mi on mi.id = i.menu_item_id
    left join categories c on c.id = mi.category_id
   where b.status = 'paid' and b.biz_date >= m_start and b.biz_date < m_end
   group by i.name_snapshot, coalesce(c.name, 'อื่นๆ');
  delete from monthly_hour_summary where month = m_start;
  insert into monthly_hour_summary (month, hour, bills_count, net_sales)
  select m_start, extract(hour from paid_at at time zone 'Asia/Bangkok')::int, count(*),
sum(total)
    from bills
   where status = 'paid' and biz_date >= m_start and biz_date < m_end
   group by 2;

  select count(*) into n_bills from bills where biz_date < m_end;
  select count(*) into n_orders
    from orders o join table_sessions s on s.id = o.session_id
   where s.status <> 'open' and coalesce(s.closed_at, s.opened_at) < ts_end;
  delete from table_sessions
   where status <> 'open' and coalesce(closed_at, opened_at) < ts_end;
  get diagnostics n_sessions = row_count;
  delete from service_requests where created_at < ts_end;
  delete from daily_counters where biz_date < m_end;
  update monthly_summary set purged_at = now() where month = m_start;
  insert into purge_log (month, bills_deleted, orders_deleted, sessions_deleted)
  values (m_start, n_bills, n_orders, n_sessions);
  return jsonb_build_object('month', m_start, 'status', 'closed',
                            'bills_deleted', n_bills, 'orders_deleted', n_orders);
end $$;

create or replace function public.run_monthly_maintenance() returns void
language plpgsql security definer set search_path = public as $$
declare grace int; cutoff date; mth date;
begin
  select purge_grace_days into grace from shop_settings where id = 1;
  cutoff := date_trunc('month', (bkk_date(now()) - grace)::timestamp)::date;

  update table_sessions s set status = 'cancelled', closed_at = now()
   where s.status = 'open' and s.opened_at < now() - interval '12 hours'
     and not exists (select 1 from orders o where o.session_id = s.id and o.status <>
'cancelled');
  for mth in
    select distinct date_trunc('month', bkk_date(coalesce(closed_at,
opened_at))::timestamp)::date
      from table_sessions
     where status <> 'open' and bkk_date(coalesce(closed_at, opened_at)) < cutoff
     order by 1
  loop
    perform close_month(mth);
  end loop;
end $$;

create or replace function public._range_totals(s date, e date) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'net_sales', coalesce(sum(net_sales), 0), 'gross_sales', coalesce(sum(gross_sales),
0),
    'discount', coalesce(sum(discount), 0), 'service_charge',
coalesce(sum(service_charge), 0),
    'vat', coalesce(sum(vat), 0), 'bills', coalesce(sum(bills_count), 0),
    'voids', coalesce(sum(void_count), 0), 'items', coalesce(sum(items_count), 0),
    'guests', coalesce(sum(guests), 0), 'cash', coalesce(sum(cash_sales), 0),
    'transfer', coalesce(sum(transfer_sales), 0), 'dine_in', coalesce(sum(dine_in_bills),
0),
    'takeaway', coalesce(sum(takeaway_bills), 0), 'qr_orders', coalesce(sum(qr_orders),
0),
    'avg_bill', case when sum(bills_count) > 0
                     then round(sum(net_sales) / sum(bills_count), 2) else 0 end)
  from daily_summary where biz_date >= s and biz_date < e
$$;

create or replace function public.get_dashboard(p_period text, p_anchor date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  a date := coalesce(p_anchor, bkk_date(now()));
  s date; e date; ps date; series jsonb; top jsonb; hours jsonb;
begin
  if not is_owner() then raise exception 'FORBIDDEN'; end if;
  case p_period
    when 'day' then s := a; e := a + 1; ps := a - 1;
    when 'week' then s := date_trunc('week', a::timestamp)::date; e := s + 7; ps := s -
7;
    when 'month' then s := date_trunc('month', a::timestamp)::date;
                      e := (s + interval '1 month')::date; ps := (s - interval '1
month')::date;
    when 'year' then s := date_trunc('year', a::timestamp)::date;
                      e := (s + interval '1 year')::date; ps := (s - interval '1
year')::date;
    else raise exception 'BAD_PERIOD';
  end case;

  if p_period = 'day' then
    select coalesce(jsonb_agg(jsonb_build_object('label', h || ':00',
             'net_sales', coalesce(x.ns, 0), 'bills', coalesce(x.bc, 0)) order by h),
'[]')
      into series
      from generate_series(0, 23) h
      left join (select extract(hour from paid_at at time zone 'Asia/Bangkok')::int hr,
                        sum(total) ns, count(*) bc
                   from bills where status = 'paid' and biz_date = s group by 1) x on x.hr
= h;
  elsif p_period in ('week','month') then
    select coalesce(jsonb_agg(jsonb_build_object('label', g::date,
             'net_sales', coalesce(d.net_sales, 0), 'bills', coalesce(d.bills_count, 0))
             order by g), '[]')
      into series
      from generate_series(s, e - 1, interval '1 day') g
      left join daily_summary d on d.biz_date = g::date;
  else
    select coalesce(jsonb_agg(jsonb_build_object('label', to_char(g, 'YYYY-MM'),
             'net_sales', (select coalesce(sum(net_sales), 0) from daily_summary
                            where biz_date >= g::date and biz_date < (g + interval '1
month')::date),
             'bills', (select coalesce(sum(bills_count), 0) from daily_summary
                        where biz_date >= g::date and biz_date < (g + interval '1
month')::date))
             order by g), '[]')
      into series
      from generate_series(s, e - 1, interval '1 month') g;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'qty', qty, 'sales', sales)
                            order by sales desc), '[]')
    into top
    from (select name, sum(qty)::int qty, sum(sales) sales from (
            select i.name_snapshot name, i.qty, i.line_total sales
              from bills b
              join orders o on o.session_id = b.session_id and o.status <> 'cancelled'
              join order_items i on i.order_id = o.id and i.status = 'active'
             where b.status = 'paid' and b.biz_date >= s and b.biz_date < e
            union all
            select mm.menu_name, mm.qty, mm.sales
              from monthly_menu_summary mm
              join monthly_summary ms on ms.month = mm.month and ms.purged_at is not null
             where mm.month >= s and mm.month < e
          ) u group by name order by sales desc limit 10) z;

  select coalesce(jsonb_agg(jsonb_build_object('hour', hr, 'bills', bc, 'net_sales', ns)
                            order by hr), '[]')
    into hours
    from (select hr, sum(bc)::int bc, sum(ns) ns from (
            select extract(hour from paid_at at time zone 'Asia/Bangkok')::int hr, 1 bc,
total ns
              from bills where status = 'paid' and biz_date >= s and biz_date < e
            union all
            select h.hour, h.bills_count, h.net_sales
              from monthly_hour_summary h
              join monthly_summary ms on ms.month = h.month and ms.purged_at is not null
             where h.month >= s and h.month < e
          ) u group by hr) z;
  return jsonb_build_object(
    'period', p_period, 'start', s, 'end', e - 1,
    'current', _range_totals(s, e), 'previous', _range_totals(ps, s),
    'series', series, 'top_menus', top, 'hours', hours,
    'detail_available', not exists (
       select 1 from monthly_summary where purged_at is not null
          and month >= date_trunc('month', s::timestamp)::date and month < e));
end $$;
-- ============ PART 8: SECURITY / REALTIME / CRON ============
alter table public.shop_settings enable row level security;
alter table public.staff_profiles enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.option_groups enable row level security;
alter table public.options enable row level security;
alter table public.menu_item_option_groups enable row level security;
alter table public.dining_tables enable row level security;
alter table public.table_sessions enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.service_requests enable row level security;
alter table public.bills enable row level security;
alter table public.daily_counters enable row level security;
alter table public.daily_summary enable row level security;
alter table public.monthly_summary enable row level security;
alter table public.monthly_menu_summary enable row level security;
alter table public.monthly_hour_summary enable row level security;
alter table public.purge_log enable row level security;

create policy cat_read on public.categories for select to anon, authenticated using
(active or public.is_staff());
create policy cat_write on public.categories for all to authenticated using
(public.is_owner()) with check (public.is_owner());
create policy menu_read on public.menu_items for select to anon, authenticated using
(active or public.is_staff());
create policy menu_write on public.menu_items for all to authenticated using
(public.is_owner()) with check (public.is_owner());
create policy og_read on public.option_groups for select to anon, authenticated using
(true);
create policy og_write on public.option_groups for all to authenticated using
(public.is_owner()) with check (public.is_owner());
create policy opt_read on public.options for select to anon, authenticated using (active
or public.is_staff());
create policy opt_write on public.options for all to authenticated using
(public.is_owner()) with check (public.is_owner());
create policy mog_read on public.menu_item_option_groups for select to anon,
authenticated using (true);
create policy mog_write on public.menu_item_option_groups for all to authenticated using
(public.is_owner()) with check (public.is_owner());

create policy settings_read on public.shop_settings for select to authenticated using
(public.is_staff());
create policy settings_write on public.shop_settings for update to authenticated using
(public.is_owner()) with check (public.is_owner());
create policy staff_read on public.staff_profiles for select to authenticated using
(user_id = auth.uid() or public.is_owner());
create policy staff_write on public.staff_profiles for all to authenticated using
(public.is_owner()) with check (public.is_owner());
create policy tables_read on public.dining_tables for select to authenticated using
(public.is_staff());
create policy tables_write on public.dining_tables for all to authenticated using
(public.is_owner()) with check (public.is_owner());

create policy sess_read on public.table_sessions for select to authenticated using
(public.is_staff());
create policy sess_upd on public.table_sessions for update to authenticated using
(public.is_staff()) with check (public.is_staff());
create policy ord_read on public.orders for select to authenticated using
(public.is_staff());
create policy ord_upd on public.orders for update to authenticated using
(public.is_staff()) with check (public.is_staff());
create policy item_read on public.order_items for select to authenticated using
(public.is_staff());
create policy item_upd on public.order_items for update to authenticated using
(public.is_staff()) with check (public.is_staff());
create policy req_read on public.service_requests for select to authenticated using
(public.is_staff());
create policy req_upd on public.service_requests for update to authenticated using
(public.is_staff()) with check (public.is_staff());
revoke insert, update, delete on public.table_sessions, public.orders, public.order_items,
  public.service_requests, public.bills from anon, authenticated;
grant update (guest_count) on public.table_sessions to authenticated;
grant update (status) on public.orders to authenticated;
grant update (status, note) on public.order_items to authenticated;
grant update (status) on public.service_requests to authenticated;

create policy bills_read on public.bills for select to authenticated using
(public.my_role() in ('owner','cashier'));
create policy daily_read on public.daily_summary for select to authenticated using
(public.is_owner());
create policy month_read on public.monthly_summary for select to authenticated using
(public.is_owner());
create policy mmenu_read on public.monthly_menu_summary for select to authenticated
using (public.is_owner());
create policy mhour_read on public.monthly_hour_summary for select to authenticated
using (public.is_owner());
create policy purge_read on public.purge_log for select to authenticated using
(public.is_owner());

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.bkk_date(timestamptz), public.my_role(),
  public.is_staff(), public.is_owner() to anon, authenticated;
grant execute on function public.place_order(text, jsonb, text),
public.get_table_status(text),
  public.call_staff(text, text) to anon, authenticated;
grant execute on function public.open_table(bigint, int),
  public.staff_place_order(bigint, jsonb, text, uuid),
  public.checkout_session(uuid, numeric, text, numeric, numeric),
  public.void_bill(uuid, text), public.get_dashboard(text, date),
  public.close_month(date), public.add_staff_by_email(text, text, text) to authenticated;

alter publication supabase_realtime add table
  public.orders, public.order_items, public.service_requests, public.table_sessions;

select cron.schedule('pos-monthly-close', '10 17 * * *',
                     $$select public.run_monthly_maintenance();$$);
