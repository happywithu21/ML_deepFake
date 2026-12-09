-- ============================================================================
-- DECEPTRA AI: Per-User Calibration & Forensic Engine Settings
-- Project: cdvqjipovdshikjbccdq
-- Safe & Idempotent (non-destructive DDL)
-- ============================================================================

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sensitivity integer not null default 75 check (sensitivity >= 10 and sensitivity <= 100),
  zero_retention boolean not null default true,
  prnu_enabled boolean not null default true,
  fft_enabled boolean not null default true,
  vocoder_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;
grant select, insert, update, delete on public.user_settings to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'user_settings' and policyname = 'Users can view own settings') then
    create policy "Users can view own settings"
      on public.user_settings for select to authenticated
      using ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'user_settings' and policyname = 'Users can insert own settings') then
    create policy "Users can insert own settings"
      on public.user_settings for insert to authenticated
      with check ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'user_settings' and policyname = 'Users can update own settings') then
    create policy "Users can update own settings"
      on public.user_settings for update to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'user_settings' and policyname = 'Users can delete own settings') then
    create policy "Users can delete own settings"
      on public.user_settings for delete to authenticated
      using ((select auth.uid()) = user_id);
  end if;
end $$;
