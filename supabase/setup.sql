-- =====================================================================
--  FoodEx database setup
--
--  How to use: Supabase dashboard → SQL Editor → New query →
--  paste this whole file → Run.
--
--  It is safe to run again later (for example after an update): tables
--  and data are kept, functions are refreshed, and the sample menu is
--  only added when the menu is empty.
--
--  All pricing rules live in this file, inside the database, so that
--  every counter, TV and the scheduler see exactly the same prices.
-- =====================================================================


-- ---------------------------------------------------------------------
--  Tables
-- ---------------------------------------------------------------------

-- One row of market-wide switches and numbers.
create table if not exists public.settings (
  id                  smallint primary key default 1 check (id = 1),
  pricing_paused      boolean      not null default false,
  demo_mode           boolean      not null default false,
  crash_until         timestamptz,
  price_step          numeric(10,2) not null default 5,    -- ₹ up per unit sold / down per idle period
  decay_seconds       integer      not null default 300,  -- idle time before a price drop (5 min)
  demo_decay_seconds  integer      not null default 60,   -- faster market while demo mode is on
  gst_percent         numeric(5,2) not null default 5,
  tv_rotate_seconds   integer      not null default 15,
  tv_page_size        integer      not null default 9 check (tv_page_size in (4, 6, 9, 12, 16)),
  timezone            text         not null default 'Asia/Kolkata',
  updated_at          timestamptz  not null default now()
);
-- Added after the first release; makes older databases match when this file is run again.
alter table public.settings add column if not exists tv_page_size integer not null default 9
  check (tv_page_size in (4, 6, 9, 12, 16));
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- Internal bookkeeping for the scheduler (not visible to browsers).
create table if not exists public.market_state (
  id            smallint primary key default 1 check (id = 1),
  demo_next_at  timestamptz
);
insert into public.market_state (id) values (1) on conflict (id) do nothing;

create table if not exists public.menu_items (
  id                uuid primary key default gen_random_uuid(),
  name              text          not null,
  category          text          not null,
  image_url         text,
  base_price        numeric(10,2) not null,
  current_price     numeric(10,2) not null,   -- filled from base_price on insert
  min_price         numeric(10,2) not null,
  max_price         numeric(10,2) not null,
  last_sold_at      timestamptz,
  timer_started_at  timestamptz   not null default now(),  -- start of the current "no sale" window
  pre_crash_price   numeric(10,2),                         -- remembered during a Market Crash
  tv_screen         smallint      not null default 1 check (tv_screen in (1, 2)),
  sort_order        integer       not null default 0,
  is_active         boolean       not null default true,
  created_at        timestamptz   not null default now(),
  updated_at        timestamptz   not null default now(),
  constraint menu_items_price_range check (min_price >= 0 and min_price <= base_price and base_price <= max_price)
);

create table if not exists public.price_history (
  id           bigint generated always as identity primary key,
  item_id      uuid          not null references public.menu_items(id) on delete cascade,
  price        numeric(10,2) not null,
  recorded_at  timestamptz   not null default now()
);
create index if not exists price_history_item_time on public.price_history (item_id, recorded_at desc);

create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  token          integer,                      -- daily token number (null for demo orders)
  business_date  date          not null,
  status         text          not null default 'new'
                   check (status in ('new', 'preparing', 'ready', 'completed')),
  subtotal       numeric(10,2) not null,
  gst_percent    numeric(5,2)  not null,
  gst            numeric(10,2) not null,
  total          numeric(10,2) not null,
  is_demo        boolean       not null default false,
  created_at     timestamptz   not null default now(),
  updated_at     timestamptz   not null default now()
);
create index if not exists orders_day on public.orders (business_date, created_at desc);
create unique index if not exists orders_token_per_day on public.orders (business_date, token) where token is not null;

create table if not exists public.order_items (
  id          bigint generated always as identity primary key,
  order_id    uuid          not null references public.orders(id) on delete cascade,
  item_id     uuid          references public.menu_items(id) on delete set null,
  item_name   text          not null,
  quantity    integer       not null check (quantity > 0),
  unit_price  numeric(10,2) not null,   -- the locked price the customer paid
  line_total  numeric(10,2) not null
);
create index if not exists order_items_order on public.order_items (order_id);

create table if not exists public.daily_tokens (
  business_date  date primary key,
  last_token     integer not null
);


-- ---------------------------------------------------------------------
--  Triggers: keep prices inside [min, max] and log every price change
-- ---------------------------------------------------------------------

create or replace function public.menu_items_before_write() returns trigger
language plpgsql as $$
begin
  if new.current_price is null then
    new.current_price := new.base_price;
  end if;
  new.current_price := least(greatest(new.current_price, new.min_price), new.max_price);
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists menu_items_before_write on public.menu_items;
create trigger menu_items_before_write
  before insert or update on public.menu_items
  for each row execute function public.menu_items_before_write();

create or replace function public.menu_items_log_price() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' or new.current_price is distinct from old.current_price then
    insert into public.price_history (item_id, price) values (new.id, new.current_price);
  end if;
  return null;
end $$;

drop trigger if exists menu_items_log_price on public.menu_items;
create trigger menu_items_log_price
  after insert or update on public.menu_items
  for each row execute function public.menu_items_log_price();


-- ---------------------------------------------------------------------
--  place_order: the only way an order is created.
--
--  p_lines: [{ "item_id": "...", "quantity": 2, "expected_price": 120 }, ...]
--
--  * Locks the ordered items (always in the same order, so two counters
--    billing at once wait for each other instead of clashing).
--  * If a price moved since the cashier showed it to the customer
--    (expected_price differs), nothing is charged and PRICE_CHANGED is
--    raised so the counter can show the new price.
--  * Customer pays the current price for every unit, then the price goes
--    up by price_step per unit (capped at max_price) and the item's
--    5-minute timer restarts.
-- ---------------------------------------------------------------------
create or replace function public.place_order(p_lines jsonb, p_is_demo boolean default false)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_settings  public.settings;
  v_crash     boolean;
  v_date      date;
  v_line      record;
  v_item      public.menu_items;
  v_lines     jsonb := '[]'::jsonb;
  v_changed   jsonb := '[]'::jsonb;
  v_subtotal  numeric(10,2) := 0;
  v_gst       numeric(10,2);
  v_token     integer;
  v_order_id  uuid;
begin
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'EMPTY_ORDER';
  end if;

  select * into v_settings from public.settings where id = 1;
  v_crash := v_settings.crash_until is not null and v_settings.crash_until > now();
  v_date  := (now() at time zone v_settings.timezone)::date;

  perform 1 from public.menu_items
   where id in (select (l->>'item_id')::uuid from jsonb_array_elements(p_lines) l)
   order by id
   for update;

  for v_line in
    select (l->>'item_id')::uuid                 as item_id,
           sum((l->>'quantity')::integer)         as quantity,
           max((l->>'expected_price')::numeric)   as expected_price
      from jsonb_array_elements(p_lines) l
     group by 1
     order by 1
  loop
    if v_line.quantity is null or v_line.quantity < 1 or v_line.quantity > 99 then
      raise exception 'INVALID_QUANTITY';
    end if;

    select * into v_item from public.menu_items where id = v_line.item_id;
    if not found or not v_item.is_active then
      raise exception 'ITEM_UNAVAILABLE';
    end if;

    if v_line.expected_price is not null and v_line.expected_price <> v_item.current_price then
      v_changed := v_changed || jsonb_build_object(
        'item_id', v_item.id, 'name', v_item.name,
        'expected_price', v_line.expected_price, 'current_price', v_item.current_price);
    end if;

    v_lines := v_lines || jsonb_build_object(
      'item_id', v_item.id, 'name', v_item.name, 'quantity', v_line.quantity,
      'unit_price', v_item.current_price, 'line_total', v_item.current_price * v_line.quantity);
    v_subtotal := v_subtotal + v_item.current_price * v_line.quantity;
  end loop;

  if jsonb_array_length(v_changed) > 0 then
    raise exception 'PRICE_CHANGED' using detail = v_changed::text;
  end if;

  v_gst := round(v_subtotal * v_settings.gst_percent / 100, 2);

  if not p_is_demo then
    insert into public.daily_tokens (business_date, last_token) values (v_date, 1)
    on conflict (business_date) do update set last_token = public.daily_tokens.last_token + 1
    returning last_token into v_token;
  end if;

  insert into public.orders (token, business_date, status, subtotal, gst_percent, gst, total, is_demo)
  values (v_token, v_date, case when p_is_demo then 'completed' else 'new' end,
          v_subtotal, v_settings.gst_percent, v_gst, v_subtotal + v_gst, p_is_demo)
  returning id into v_order_id;

  insert into public.order_items (order_id, item_id, item_name, quantity, unit_price, line_total)
  select v_order_id, (l->>'item_id')::uuid, l->>'name', (l->>'quantity')::integer,
         (l->>'unit_price')::numeric, (l->>'line_total')::numeric
    from jsonb_array_elements(v_lines) l;

  -- Prices are frozen while live pricing is paused or a Market Crash is on.
  update public.menu_items m
     set current_price = case
           when v_settings.pricing_paused or v_crash then m.current_price
           else least(m.max_price, m.current_price + v_settings.price_step * (l->>'quantity')::integer)
         end,
         last_sold_at     = now(),
         timer_started_at = now()
    from jsonb_array_elements(v_lines) l
   where m.id = (l->>'item_id')::uuid;

  return public.order_json(v_order_id);
end $$;

create or replace function public.order_json(p_order_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(o) || jsonb_build_object('items', coalesce((
           select jsonb_agg(to_jsonb(oi) order by oi.id)
             from public.order_items oi where oi.order_id = o.id), '[]'::jsonb))
    from public.orders o
   where o.id = p_order_id;
$$;


-- ---------------------------------------------------------------------
--  tick: the market heartbeat. Run by the scheduler every few seconds
--  (and by the TV screens as a backup). Safe to call any number of times.
--
--  1. Ends a Market Crash whose time is up (prices go back to where
--     they were before the crash).
--  2. Demo mode: places a random simulated order now and then.
--  3. Price drops: every item not sold for decay_seconds drops by
--     price_step (never below min_price) and its timer restarts.
-- ---------------------------------------------------------------------
create or replace function public.tick() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_state     public.market_state;
  v_settings  public.settings;
  v_decay     integer;
  v_pick      uuid;
begin
  -- Only one tick at a time; a second caller just returns.
  select * into v_state from public.market_state where id = 1 for update skip locked;
  if not found then
    return jsonb_build_object('server_time', now(), 'skipped', true);
  end if;

  select * into v_settings from public.settings where id = 1;

  if v_settings.crash_until is not null and v_settings.crash_until <= now() then
    perform public.end_crash();
    select * into v_settings from public.settings where id = 1;
  end if;

  if v_settings.demo_mode and (v_state.demo_next_at is null or v_state.demo_next_at <= now()) then
    -- Simulated customers like a bargain: cheaper-than-usual items get picked more often.
    select id into v_pick
      from public.menu_items
     where is_active
     order by random() * (current_price / base_price) ^ 2
     limit 1;
    if v_pick is not null then
      perform public.place_order(
        jsonb_build_array(jsonb_build_object('item_id', v_pick, 'quantity', case when random() < 0.25 then 2 else 1 end)),
        true);
    end if;
    update public.market_state set demo_next_at = now() + make_interval(secs => 3 + random() * 5) where id = 1;
  end if;

  if not v_settings.pricing_paused and v_settings.crash_until is null then
    v_decay := case when v_settings.demo_mode then v_settings.demo_decay_seconds else v_settings.decay_seconds end;

    -- Items being sold right now are skipped (their timer is about to restart anyway).
    with due as (
      select id, floor(extract(epoch from now() - timer_started_at) / v_decay)::integer as periods
        from public.menu_items
       where is_active and timer_started_at <= now() - make_interval(secs => v_decay)
       order by id
       for update skip locked
    )
    update public.menu_items m
       set current_price    = greatest(m.min_price, m.current_price - v_settings.price_step * due.periods),
           timer_started_at = m.timer_started_at + make_interval(secs => v_decay * due.periods)
      from due
     where m.id = due.id;
  end if;

  return jsonb_build_object('server_time', now());
end $$;


-- ---------------------------------------------------------------------
--  Admin controls (only callable from the server with the secret key)
-- ---------------------------------------------------------------------

create or replace function public.restart_all_timers() returns void
language sql security definer set search_path = public as $$
  update public.menu_items set timer_started_at = now()
   where id in (select id from public.menu_items order by id for update);
$$;

create or replace function public.set_pricing_paused(p_paused boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.settings set pricing_paused = p_paused, updated_at = now() where id = 1;
  -- On resume every item gets a fresh 5 minutes, so nothing drops instantly.
  if not p_paused then
    perform public.restart_all_timers();
  end if;
end $$;

create or replace function public.set_demo_mode(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.settings set demo_mode = p_on, updated_at = now() where id = 1;
  update public.market_state set demo_next_at = null where id = 1;
  perform public.restart_all_timers();
end $$;

create or replace function public.reset_prices() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.settings set crash_until = null, updated_at = now() where id = 1;
  update public.menu_items
     set current_price = base_price, pre_crash_price = null, timer_started_at = now()
   where id in (select id from public.menu_items order by id for update);
end $$;

-- Market Crash: every price falls to its minimum for p_minutes, then
-- returns to what it was before. Calling again while active extends it.
create or replace function public.start_crash(p_minutes integer) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_already boolean;
begin
  if p_minutes is null or p_minutes < 1 or p_minutes > 240 then
    raise exception 'INVALID_MINUTES';
  end if;

  select crash_until is not null into v_already from public.settings where id = 1 for update;
  update public.settings set crash_until = now() + make_interval(mins => p_minutes), updated_at = now() where id = 1;

  if not v_already then
    update public.menu_items
       set pre_crash_price = current_price, current_price = min_price, timer_started_at = now()
     where id in (select id from public.menu_items order by id for update);
  end if;
end $$;

create or replace function public.end_crash() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.settings set crash_until = null, updated_at = now() where id = 1;
  update public.menu_items
     set current_price = coalesce(pre_crash_price, current_price), pre_crash_price = null, timer_started_at = now()
   where id in (select id from public.menu_items order by id for update);
end $$;

-- Last p_points prices of every item, oldest first (for the charts).
create or replace function public.recent_history(p_points integer default 30)
returns table (item_id uuid, price numeric, recorded_at timestamptz)
language sql stable set search_path = public as $$
  select m.id, h.price, h.recorded_at
    from public.menu_items m
    cross join lateral (
      select ph.price, ph.recorded_at
        from public.price_history ph
       where ph.item_id = m.id
       order by ph.recorded_at desc
       limit least(p_points, 500)
    ) h
   order by m.id, h.recorded_at;
$$;


-- ---------------------------------------------------------------------
--  Security: browsers (the public "anon" key) may only READ the menu,
--  settings and price history, and call tick(). Everything else goes
--  through the FoodEx server, which checks the staff/admin password.
-- ---------------------------------------------------------------------

alter table public.settings      enable row level security;
alter table public.market_state  enable row level security;
alter table public.menu_items    enable row level security;
alter table public.price_history enable row level security;
alter table public.orders        enable row level security;
alter table public.order_items   enable row level security;
alter table public.daily_tokens  enable row level security;

drop policy if exists "public read" on public.settings;
create policy "public read" on public.settings for select to anon, authenticated using (true);
drop policy if exists "public read" on public.menu_items;
create policy "public read" on public.menu_items for select to anon, authenticated using (true);
drop policy if exists "public read" on public.price_history;
create policy "public read" on public.price_history for select to anon, authenticated using (true);

revoke execute on function public.place_order(jsonb, boolean)  from public, anon, authenticated;
revoke execute on function public.order_json(uuid)             from public, anon, authenticated;
revoke execute on function public.restart_all_timers()         from public, anon, authenticated;
revoke execute on function public.set_pricing_paused(boolean)  from public, anon, authenticated;
revoke execute on function public.set_demo_mode(boolean)       from public, anon, authenticated;
revoke execute on function public.reset_prices()               from public, anon, authenticated;
revoke execute on function public.start_crash(integer)         from public, anon, authenticated;
revoke execute on function public.end_crash()                  from public, anon, authenticated;
grant  execute on function public.tick()                       to anon, authenticated;
grant  execute on function public.recent_history(integer)      to anon, authenticated;


-- ---------------------------------------------------------------------
--  Sample menu (only when the menu is empty)
-- ---------------------------------------------------------------------
insert into public.menu_items (name, category, image_url, base_price, min_price, max_price, tv_screen, sort_order)
select * from (values
  ('Chicken Kathi Roll',    'Rolls',       'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/25/Chicken_Kathi_Roll_%285646735923%29.jpg/960px-Chicken_Kathi_Roll_%285646735923%29.jpg', 120.00, 90.00, 180.00, 1, 1),
  ('Paneer Tikka Roll',     'Rolls',       'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/Paneer_kathi_roll_homemade.jpg/960px-Paneer_kathi_roll_homemade.jpg', 110.00, 80.00, 165.00, 1, 2),
  ('Egg Roll',              'Rolls',       'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bc/EGG_ROLL.JPG/960px-EGG_ROLL.JPG', 90.00, 65.00, 135.00, 1, 3),
  ('Hyderabadi Biryani',    'Biryani',     'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/Chicken_Hyderabadi_Biryani.JPG/960px-Chicken_Hyderabadi_Biryani.JPG', 220.00, 170.00, 300.00, 1, 4),
  ('Veg Dum Biryani',       'Biryani',     'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/09/Vegetable_Biryani_IMG_001.jpg/960px-Vegetable_Biryani_IMG_001.jpg', 180.00, 135.00, 250.00, 1, 5),
  ('Egg Biryani',           'Biryani',     'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/Egg_Biryani_and_Chicken_Chap.jpg/960px-Egg_Biryani_and_Chicken_Chap.jpg', 170.00, 130.00, 240.00, 1, 6),
  ('Masala Dosa',           'South Indian','https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Masala_Dosa_in_Banana_Leaf_with_Chutney.jpg/960px-Masala_Dosa_in_Banana_Leaf_with_Chutney.jpg', 90.00, 65.00, 130.00, 1, 7),
  ('Idli Vada Sambar',      'South Indian','https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Sambar_idli-vada.jpg/960px-Sambar_idli-vada.jpg', 70.00, 50.00, 100.00, 1, 8),
  ('Onion Uttapam',         'South Indian','https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Mini_Uttappam.jpg/960px-Mini_Uttappam.jpg', 80.00, 60.00, 120.00, 1, 9),
  ('Classic Veg Burger',    'Burgers',     'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/41/The_ultimate_veggie_burger.jpg/960px-The_ultimate_veggie_burger.jpg', 110.00, 80.00, 160.00, 2, 10),
  ('Crispy Chicken Burger', 'Burgers',     'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Fried_chicken_burger_.jpg/960px-Fried_chicken_burger_.jpg', 150.00, 110.00, 210.00, 2, 11),
  ('Aloo Tikki Burger',     'Burgers',     'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/Aloo_Tikki_Burger.jpg/960px-Aloo_Tikki_Burger.jpg', 80.00, 60.00, 120.00, 2, 12),
  ('Pav Bhaji',             'Street Food', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1a/Pav_bhaji.jpg/960px-Pav_bhaji.jpg', 100.00, 75.00, 145.00, 2, 13),
  ('Chole Bhature',         'Street Food', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/Chole_Bhature_1.jpg/960px-Chole_Bhature_1.jpg', 130.00, 95.00, 185.00, 2, 14),
  ('Vada Pav',              'Street Food', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Crunchy_Crispy_Vada_pav.jpg/960px-Crunchy_Crispy_Vada_pav.jpg', 40.00, 25.00, 65.00, 2, 15),
  ('Mango Lassi',           'Drinks',      'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7b/Tasty_Mango_lassi_picture.JPG/960px-Tasty_Mango_lassi_picture.JPG', 80.00, 55.00, 120.00, 2, 16),
  ('Watermelon Juice',      'Drinks',      'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/Watermelon_Juice_1.jpg/960px-Watermelon_Juice_1.jpg', 60.00, 40.00, 90.00, 2, 17),
  ('Masala Chai',           'Drinks',      'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/04/Masala_Chai.JPG/960px-Masala_Chai.JPG', 30.00, 20.00, 50.00, 2, 18)
) as seed (name, category, image_url, base_price, min_price, max_price, tv_screen, sort_order)
where not exists (select 1 from public.menu_items);


-- @supabase-only begin  (the automated tests skip everything below)
-- ---------------------------------------------------------------------
--  Live updates, photo storage and the scheduler (Supabase features)
-- ---------------------------------------------------------------------

-- Send menu and settings changes to every screen instantly.
do $$ begin
  alter publication supabase_realtime add table public.menu_items;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.settings;
exception when duplicate_object then null; end $$;

-- Public bucket for food photos uploaded from the admin panel.
insert into storage.buckets (id, name, public)
values ('food-images', 'food-images', true)
on conflict (id) do nothing;

-- Run the market heartbeat every 10 seconds (falls back to every minute
-- on databases whose scheduler cannot do seconds).
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
do $$ begin
  perform cron.schedule('foodex-tick', '10 seconds', 'select public.tick()');
exception when others then
  perform cron.schedule('foodex-tick', '* * * * *', 'select public.tick()');
end $$;
-- Keep the scheduler's own log small.
select cron.schedule('foodex-cleanup', '17 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '2 days'$$);
-- @supabase-only end
