create extension if not exists pgcrypto;

create table if not exists public.staff_applications (
  id uuid primary key default gen_random_uuid(),
  application_number bigint generated always as identity,
  minecraft_username text not null check (char_length(btrim(minecraft_username)) between 2 and 32),
  discord_username text not null check (char_length(btrim(discord_username)) between 2 and 64),
  age integer not null check (age >= 13 and age <= 99),
  previous_staff text not null check (previous_staff in ('Hayır', 'Evet, kısa süre', 'Evet, uzun süre')),
  daily_hours numeric not null check (daily_hours >= 0 and daily_hours <= 24),
  rank text not null check (rank in ('Moderatör', 'Etkinlik Sorumlusu', 'Destek Uzmanı', 'Admin')),
  motivation text not null check (char_length(btrim(motivation)) between 20 and 1200),
  introduction text not null check (char_length(btrim(introduction)) between 20 and 1200),
  contribution text not null check (char_length(btrim(contribution)) between 20 and 1200),
  status text not null default 'Beklemede' check (status in ('Beklemede','İnceleniyor','Kabul Edildi','Reddedildi')),
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.staff_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.staff_admins enable row level security;

alter table public.staff_applications enable row level security;

grant usage on schema public to anon, authenticated;
revoke all on table public.staff_applications from public, anon, authenticated;
grant insert (
  minecraft_username,
  discord_username,
  age,
  previous_staff,
  daily_hours,
  rank,
  motivation,
  introduction,
  contribution
) on table public.staff_applications to anon, authenticated;
grant select, update, delete on table public.staff_applications to authenticated;
revoke all on table public.staff_admins from public, anon, authenticated;
grant select on table public.staff_admins to authenticated;

create or replace function public.is_staff_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.staff_admins AS admins
    where admins.user_id = auth.uid()
  );
$$;

revoke all on function public.is_staff_admin() from public, anon, authenticated;
grant execute on function public.is_staff_admin() to authenticated;

drop policy if exists "applications_insert_public" on public.staff_applications;
create policy "applications_insert_public"
on public.staff_applications
for insert
to anon, authenticated
with check (
  char_length(btrim(minecraft_username)) between 2 and 32
  and char_length(btrim(discord_username)) between 2 and 64
  and age between 13 and 99
  and daily_hours between 0 and 24
  and previous_staff in ('Hayır', 'Evet, kısa süre', 'Evet, uzun süre')
  and rank in ('Moderatör', 'Etkinlik Sorumlusu', 'Destek Uzmanı', 'Admin')
  and char_length(btrim(motivation)) between 20 and 1200
  and char_length(btrim(introduction)) between 20 and 1200
  and char_length(btrim(contribution)) between 20 and 1200
  and status = 'Beklemede'
  and admin_note = ''
);

drop policy if exists "applications_select_admin" on public.staff_applications;
create policy "applications_select_admin"
on public.staff_applications
for select
to authenticated
using (public.is_staff_admin());

drop policy if exists "applications_update_admin" on public.staff_applications;
create policy "applications_update_admin"
on public.staff_applications
for update
to authenticated
using (public.is_staff_admin())
with check (public.is_staff_admin());

drop policy if exists "applications_delete_admin" on public.staff_applications;
create policy "applications_delete_admin"
on public.staff_applications
for delete
to authenticated
using (public.is_staff_admin());

drop policy if exists "admins_select_self" on public.staff_admins;
create policy "admins_select_self"
on public.staff_admins
for select
to authenticated
using (user_id = auth.uid());

create or replace function public.touch_application_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists staff_applications_touch_updated_at on public.staff_applications;
create trigger staff_applications_touch_updated_at
before update on public.staff_applications
for each row execute function public.touch_application_updated_at();

do $$
begin
  if exists (
    select 1
    from pg_catalog.pg_publication
    where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'staff_applications'
  ) then
    alter publication supabase_realtime add table public.staff_applications;
  end if;
end;
$$;