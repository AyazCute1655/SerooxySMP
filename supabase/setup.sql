create extension if not exists pgcrypto;

create table if not public.staff_applications (
  id uuid primary key default gen_random_uuid(),
  application_number bigint generated always as identity,
  minecraft_username text not null,
  discord_username text not null,
  age integer not null check (age >= 13 and age <= 99),
  previous_staff text not null,
  daily_hours numeric not null check (daily_hours >= 0 and daily_hours <= 24),
  rank text not null,
  motivation text not null,
  introduction text not null,
  contribution text not null,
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

create or replace function public.is_staff_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.staff_admins
    where user_id = auth.uid()
  );
$$;

drop policy if exists "applications_insert_public" on public.staff_applications;
create policy "applications_insert_public"
on public.staff_applications
for insert
to anon, authenticated
with check (true);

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
