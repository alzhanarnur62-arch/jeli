-- Jeli: база замеров мобильной связи. Выполнить целиком в Supabase → SQL Editor.
-- Писать в таблицу напрямую нельзя: только через функции ниже, они проверяют данные и частоту.

create table if not exists public.measurements (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  tech        text not null check (tech in ('4G', '5G')),
  operator    text not null check (operator in ('kcell', 'activ', 'beeline', 'tele2', 'altel', 'izi', 'other')),
  district    text not null check (district in ('alatau', 'almaly', 'auezov', 'bostandyk', 'zhetysu', 'medeu', 'nauryzbai', 'turksib', 'other')),
  place       text not null check (place in ('indoor', 'outdoor')),
  lat         numeric(6, 3) check (lat between 40 and 56),
  lng         numeric(6, 3) check (lng between 46 and 88),
  down_mbps   numeric(7, 1) not null check (down_mbps > 0 and down_mbps <= 5000),
  up_mbps     numeric(7, 1) not null check (up_mbps > 0 and up_mbps <= 2000),
  ping_ms     numeric(6, 1) not null check (ping_ms > 0 and ping_ms <= 5000),
  jitter_ms   numeric(6, 1) not null check (jitter_ms >= 0 and jitter_ms <= 5000),
  device_id   uuid,
  check ((lat is null) = (lng is null))
);

create index if not exists measurements_created_idx on public.measurements (created_at desc);
create index if not exists measurements_device_idx on public.measurements (device_id, created_at desc);

alter table public.measurements enable row level security;

drop policy if exists "read measurements" on public.measurements;
create policy "read measurements" on public.measurements for select to anon, authenticated using (true);

-- device_id наружу не отдаём: по нему человек видит и удаляет свои замеры
revoke all on public.measurements from anon, authenticated;
grant select (id, created_at, tech, operator, district, place, lat, lng,
              down_mbps, up_mbps, ping_ms, jitter_ms)
  on public.measurements to anon, authenticated;

create or replace function public.submit_measurement(
  p_device uuid, p_tech text, p_operator text, p_district text, p_place text,
  p_lat numeric, p_lng numeric, p_down numeric, p_up numeric, p_ping numeric, p_jitter numeric
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  new_id uuid;
begin
  if p_device is null then
    raise exception 'device_required' using errcode = 'P0001';
  end if;
  -- один и тот же телефон: не два запроса одновременно
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_device::text));
  if exists (select 1 from public.measurements m
             where m.device_id = p_device and m.created_at > now() - interval '20 seconds') then
    raise exception 'too_fast' using errcode = 'P0001';
  end if;
  if (select count(*) from public.measurements m
      where m.device_id = p_device and m.created_at > now() - interval '1 day') >= 60 then
    raise exception 'daily_limit' using errcode = 'P0001';
  end if;
  if (select count(*) from public.measurements m
      where m.created_at > now() - interval '1 hour') >= 1000 then
    raise exception 'busy' using errcode = 'P0001';
  end if;

  insert into public.measurements
    (device_id, tech, operator, district, place, lat, lng, down_mbps, up_mbps, ping_ms, jitter_ms)
  values
    (p_device, p_tech, p_operator, p_district, p_place, p_lat, p_lng, p_down, p_up, p_ping, p_jitter)
  returning id into new_id;
  return new_id;
end $$;

create or replace function public.my_measurements(p_device uuid)
returns table (id uuid, created_at timestamptz, tech text, operator text, district text, place text,
               lat numeric, lng numeric, down_mbps numeric, up_mbps numeric, ping_ms numeric,
               jitter_ms numeric)
language sql stable security definer set search_path = ''
as $$
  select m.id, m.created_at, m.tech, m.operator, m.district, m.place, m.lat, m.lng,
         m.down_mbps, m.up_mbps, m.ping_ms, m.jitter_ms
  from public.measurements m
  where m.device_id = p_device
  order by m.created_at desc
  limit 200
$$;

create or replace function public.delete_measurement(p_device uuid, p_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.measurements m where m.id = p_id and m.device_id = p_device;
  return found;
end $$;

-- Медианы для сравнения: целиком, по операторам и по районам
create or replace function public.measurement_stats(p_days int default 90)
returns table (dim text, key text, tech text, n bigint,
               down_p50 numeric, down_p10 numeric, down_p90 numeric,
               up_p50 numeric, ping_p50 numeric, jitter_p50 numeric)
language sql stable security invoker set search_path = ''
as $$
  with base as (
    select m.tech, m.operator, m.district, m.down_mbps::float8 as d, m.up_mbps::float8 as u,
           m.ping_ms::float8 as p, m.jitter_ms::float8 as j
    from public.measurements m
    where m.created_at > now() - pg_catalog.make_interval(days => least(greatest(p_days, 1), 365))
  ), flat as (
    select 'all' as dim, 'all' as key, b.* from base b
    union all select 'operator', b.operator, b.* from base b
    union all select 'district', b.district, b.* from base b
  )
  select f.dim, f.key, f.tech, count(*),
         round((percentile_cont(0.5) within group (order by f.d))::numeric, 1),
         round((percentile_cont(0.1) within group (order by f.d))::numeric, 1),
         round((percentile_cont(0.9) within group (order by f.d))::numeric, 1),
         round((percentile_cont(0.5) within group (order by f.u))::numeric, 1),
         round((percentile_cont(0.5) within group (order by f.p))::numeric, 1),
         round((percentile_cont(0.5) within group (order by f.j))::numeric, 1)
  from flat f
  group by f.dim, f.key, f.tech
$$;

revoke all on function public.submit_measurement(uuid, text, text, text, text, numeric, numeric, numeric, numeric, numeric, numeric) from public;
revoke all on function public.my_measurements(uuid) from public;
revoke all on function public.delete_measurement(uuid, uuid) from public;
revoke all on function public.measurement_stats(int) from public;
grant execute on function public.submit_measurement(uuid, text, text, text, text, numeric, numeric, numeric, numeric, numeric, numeric) to anon, authenticated;
grant execute on function public.my_measurements(uuid) to anon, authenticated;
grant execute on function public.delete_measurement(uuid, uuid) to anon, authenticated;
grant execute on function public.measurement_stats(int) to anon, authenticated;
