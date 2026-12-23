-- Executar uma vez no SQL Editor do projeto Supabase do inventário.
begin;

-- Uma única data para todo o catálogo, mesmo depois de eliminar o último artigo.
create table if not exists public.catalog_last_update (
  id smallint primary key check (id = 1),
  updated_at timestamptz not null
);

insert into public.catalog_last_update (id, updated_at)
select 1, coalesce(max(created_at), now()) from public.products
on conflict (id) do nothing;

alter table public.catalog_last_update enable row level security;
revoke all on public.catalog_last_update from public, anon, authenticated;
grant select on public.catalog_last_update to anon, authenticated;
drop policy if exists catalog_timestamp_read on public.catalog_last_update;
create policy catalog_timestamp_read on public.catalog_last_update
  for select to anon, authenticated using (true);

-- A data é guardada na mesma transação que a alteração do produto ou do tamanho.
create or replace function public.record_catalog_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new is not distinct from old then
    return null;
  end if;

  update public.catalog_last_update
     set updated_at = greatest(updated_at, clock_timestamp())
   where id = 1;
  return null;
end;
$$;

revoke execute on function public.record_catalog_change() from public, anon, authenticated;

create or replace trigger products_catalog_change
  after insert or update or delete on public.products
  for each row execute function public.record_catalog_change();

create or replace trigger sizes_catalog_change
  after insert or update or delete on public.product_sizes
  for each row execute function public.record_catalog_change();

-- As visitas vivem fora das tabelas do catálogo e nunca alteram a data pública.
create schema if not exists inventory_stats;
revoke all on schema inventory_stats from public, anon, authenticated;

create table if not exists inventory_stats.visits (
  day date not null,
  visitor uuid not null,
  last_seen timestamptz not null,
  mobile boolean not null,
  hours smallint[] not null,
  whatsapp integer not null default 0,
  primary key (day, visitor)
);

create table if not exists inventory_stats.photo_views (
  day date not null,
  product_id bigint not null,
  views bigint not null,
  primary key (day, product_id)
);

revoke all on inventory_stats.visits, inventory_stats.photo_views from public, anon, authenticated;

-- Só o servidor decide a data e os incrementos. Cada navegador ocupa uma linha por dia.
create or replace function public.record_catalog_visit(
  p_visitor uuid, p_mobile boolean, p_photo bigint default null, p_whatsapp boolean default false
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  local_time timestamp := now() at time zone 'Europe/Lisbon';
  h smallint := extract(hour from local_time);
begin
  insert into inventory_stats.visits as v (day, visitor, last_seen, mobile, hours, whatsapp)
  values (local_time::date, p_visitor, now(), p_mobile, array[h], case when p_whatsapp then 1 else 0 end)
  on conflict (day, visitor) do update set
    last_seen = greatest(v.last_seen, excluded.last_seen),
    hours = case when h = any(v.hours) then v.hours else array_append(v.hours, h) end,
    whatsapp = v.whatsapp + excluded.whatsapp;

  if p_photo is not null and exists (select 1 from public.products where id = p_photo) then
    insert into inventory_stats.photo_views as p (day, product_id, views)
    values (local_time::date, p_photo, 1)
    on conflict (day, product_id) do update set views = p.views + 1;
  end if;
end;
$$;

revoke all on function public.record_catalog_visit(uuid, boolean, bigint, boolean) from public, authenticated;
grant execute on function public.record_catalog_visit(uuid, boolean, bigint, boolean) to anon;

-- O painel recebe apenas totais e séries agregadas.
create or replace function public.catalog_statistics(p_days integer default 7)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'Europe/Lisbon')::date;
  since_day date := today - (case when p_days in (7, 30, 90) then p_days else 7 end) + 1;
begin
  return (
    with recent as (
      select * from inventory_stats.visits where day between since_day and today
    ), days as (
      select since_day + i as day from generate_series(0, today - since_day) i
    ), daily as (
      select day, count(visitor) as visitors from days left join recent using (day) group by day
    ), photos as (
      select p.name, sum(v.views) as views
      from inventory_stats.photo_views v join public.products p on p.id = v.product_id
      where v.day between since_day and today
      group by p.id, p.name order by views desc, p.name limit 5
    )
    select jsonb_build_object(
      'online', count(distinct visitor) filter (where last_seen > now() - interval '60 seconds'),
      'today', count(*) filter (where day = today),
      'yesterday', count(*) filter (where day = today - 1),
      'week', count(distinct visitor) filter (where day >= date_trunc('week', today::timestamp)::date),
      'month', count(distinct visitor) filter (where day >= date_trunc('month', today::timestamp)::date),
      'total', count(distinct visitor),
      'last7', count(distinct visitor) filter (where day >= today - 6),
      'previous7', count(distinct visitor) filter (where day between today - 13 and today - 7),
      'series', (select jsonb_agg(to_jsonb(d) order by d.day) from daily d),
      'whatsapp', (select coalesce(sum(whatsapp), 0) from recent),
      'mobile', (select round(100 * avg(mobile::int)) from recent),
      'peak', (select h from recent, unnest(hours) h group by h order by count(*) desc, h limit 1),
      'photos', coalesce((select jsonb_agg(to_jsonb(p) order by p.views desc, p.name) from photos p), '[]'::jsonb)
    ) from inventory_stats.visits
  );
end;
$$;

revoke all on function public.catalog_statistics(integer) from public, anon;
grant execute on function public.catalog_statistics(integer) to authenticated;

alter table public.catalog_last_update add column if not exists analytics_enabled boolean not null default true;
notify pgrst, 'reload schema';
commit;
