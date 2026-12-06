-- SlotBook core schema: businesses, services, weekly hours, days off, bookings.
-- Apply by hand (e.g. Supabase SQL editor). Safe to read top to bottom; no data is dropped.

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.businesses (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null unique references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 100),
  slug        text not null unique
              check (char_length(slug) between 3 and 60 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  time_zone   text not null default 'Europe/London' check (char_length(time_zone) between 1 and 64),
  currency    text not null default 'gbp' check (currency ~ '^[a-z]{3}$'),
  created_at  timestamptz not null default now()
);

create table public.services (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses (id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 1 and 100),
  duration_min  integer not null check (duration_min > 0 and duration_min <= 480),
  price_cents   integer not null check (price_cents >= 0 and price_cents <= 10000000),
  deposit_cents integer not null check (deposit_cents >= 0 and deposit_cents <= price_cents),
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  -- lets bookings reference (service, business) together so a booking can't point at another business's service
  unique (id, business_id)
);
create index services_business_id_idx on public.services (business_id);

create table public.weekly_hours (
  business_id uuid not null references public.businesses (id) on delete cascade,
  day         smallint not null check (day between 0 and 6), -- 0 = Sunday ... 6 = Saturday
  is_open     boolean not null default false,
  start_time  time not null default '09:00',
  end_time    time not null default '17:00',
  primary key (business_id, day),
  check (end_time > start_time)
);

create table public.days_off (
  business_id uuid not null references public.businesses (id) on delete cascade,
  day         date not null,
  primary key (business_id, day)
);

create table public.bookings (
  id                uuid primary key default gen_random_uuid(),
  business_id       uuid not null references public.businesses (id) on delete cascade,
  service_id        uuid not null,
  customer_name     text not null check (char_length(btrim(customer_name)) between 1 and 100),
  customer_email    text not null check (char_length(customer_email) between 3 and 254 and customer_email like '%_@_%'),
  customer_phone    text not null check (char_length(customer_phone) between 3 and 32),
  starts_at         timestamptz not null,
  ends_at           timestamptz not null,
  status            text not null default 'pending'
                    check (status in ('pending', 'confirmed', 'cancelled', 'expired')),
  deposit_cents     integer not null check (deposit_cents >= 0),
  stripe_session_id text unique check (char_length(stripe_session_id) between 1 and 255),
  expires_at        timestamptz,
  created_at        timestamptz not null default now(),
  check (ends_at > starts_at),
  foreign key (service_id, business_id) references public.services (id, business_id) on delete restrict,
  -- No double booking: active bookings of one business may never overlap.
  constraint bookings_no_overlap exclude using gist (
    business_id with =,
    tstzrange(starts_at, ends_at) with &&
  ) where (status in ('pending', 'confirmed'))
);
create index bookings_business_starts_idx on public.bookings (business_id, starts_at);

-- ---------------------------------------------------------------------------
-- Time zone validation (a CHECK can't look up the catalog)
-- ---------------------------------------------------------------------------

create or replace function public.validate_business_time_zone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'invalid time zone' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger businesses_validate_time_zone
  before insert or update of time_zone on public.businesses
  for each row execute function public.validate_business_time_zone();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.businesses   enable row level security;
alter table public.services     enable row level security;
alter table public.weekly_hours enable row level security;
alter table public.days_off     enable row level security;
alter table public.bookings     enable row level security;

-- businesses
create policy "Public can read businesses" on public.businesses
  for select to anon, authenticated using (true);
create policy "Owners update their business" on public.businesses
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- services
create policy "Public can read active services" on public.services
  for select to anon, authenticated using (active);
create policy "Owners read their services" on public.services
  for select to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())));
create policy "Owners add services" on public.services
  for insert to authenticated
  with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())));
create policy "Owners update their services" on public.services
  for update to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())));
create policy "Owners delete their services" on public.services
  for delete to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())));

-- weekly_hours (rows are created by the signup trigger; owners only edit them)
create policy "Public can read weekly hours" on public.weekly_hours
  for select to anon, authenticated using (true);
create policy "Owners update their weekly hours" on public.weekly_hours
  for update to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())));

-- days_off
create policy "Public can read days off" on public.days_off
  for select to anon, authenticated using (true);
create policy "Owners add days off" on public.days_off
  for insert to authenticated
  with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())));
create policy "Owners delete their days off" on public.days_off
  for delete to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())));

-- bookings: never public. Owners read them and may change the status (e.g. cancel).
-- Inserts happen only on the server with the service role (Part 2).
create policy "Owners read their bookings" on public.bookings
  for select to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())));
create policy "Owners update their bookings" on public.bookings
  for update to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- Table privileges: start from nothing, grant only what the app needs
-- ---------------------------------------------------------------------------

revoke all on table public.businesses, public.services, public.weekly_hours, public.days_off, public.bookings
  from public, anon, authenticated;

-- anon: read the public booking page data (owner_id stays hidden from anon)
grant select (id, name, slug, time_zone, currency, created_at) on public.businesses to anon;
grant select on public.services, public.weekly_hours, public.days_off to anon;

-- authenticated: public reads + what the owner policies allow
grant select on public.businesses to authenticated;
grant update (name, slug, time_zone, currency) on public.businesses to authenticated;
grant select, insert, delete on public.services to authenticated;
grant update (name, duration_min, price_cents, deposit_cents, active) on public.services to authenticated;
grant select on public.weekly_hours to authenticated;
grant update (is_open, start_time, end_time) on public.weekly_hours to authenticated;
grant select, insert, delete on public.days_off to authenticated;
grant select on public.bookings to authenticated;
grant update (status) on public.bookings to authenticated;

-- ---------------------------------------------------------------------------
-- Busy times for the public booking page (no customer data leaves the DB)
-- ---------------------------------------------------------------------------

create or replace function public.get_busy_ranges(p_slug text, p_from timestamptz, p_to timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select bk.starts_at, bk.ends_at
  from public.bookings bk
  join public.businesses biz on biz.id = bk.business_id
  where biz.slug = p_slug
    and bk.status in ('pending', 'confirmed')
    and bk.starts_at < p_to
    and bk.ends_at > p_from
    and p_to > p_from
    and p_to - p_from <= interval '62 days'
  order by bk.starts_at;
$$;

revoke all on function public.get_busy_ranges(text, timestamptz, timestamptz) from public;
grant execute on function public.get_busy_ranges(text, timestamptz, timestamptz) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- New user -> business + default weekly hours
-- ---------------------------------------------------------------------------

create or replace function public.create_business_for_user(p_user_id uuid, p_business_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name     text;
  v_base     text;
  v_slug     text;
  v_business uuid;
  v_try      integer := 0;
begin
  v_name := left(btrim(coalesce(p_business_name, '')), 100);
  if v_name = '' then
    v_name := 'My business';
  end if;

  v_base := btrim(regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'), '-');
  v_base := btrim(left(v_base, 50), '-');
  if char_length(v_base) < 3 then
    v_base := btrim(v_base || '-business', '-');
  end if;
  v_slug := v_base;

  loop
    begin
      insert into public.businesses (owner_id, name, slug)
      values (p_user_id, v_name, v_slug)
      returning id into v_business;
      exit;
    exception when unique_violation then
      if exists (select 1 from public.businesses where owner_id = p_user_id) then
        raise;
      end if;
      v_try := v_try + 1;
      if v_try > 30 then
        raise;
      elsif v_try > 10 then
        v_slug := v_base || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);
      else
        v_slug := v_base || '-' || (v_try + 1);
      end if;
    end;
  end loop;

  insert into public.weekly_hours (business_id, day, is_open, start_time, end_time)
  select v_business, d, d between 1 and 5, '09:00', '17:00'
  from generate_series(0, 6) as d;

  return v_business;
end;
$$;

revoke all on function public.create_business_for_user(uuid, text) from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.create_business_for_user(new.id, new.raw_user_meta_data ->> 'business_name');
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.validate_business_time_zone() from public, anon, authenticated;

create trigger on_auth_user_created_slotbook
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users who signed up before this migration also get a business.
select public.create_business_for_user(u.id, u.raw_user_meta_data ->> 'business_name')
from auth.users u
where not exists (select 1 from public.businesses b where b.owner_id = u.id);
