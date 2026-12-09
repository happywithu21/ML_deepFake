-- ============================================================================
-- DECEPTRA AI: Per-User Forensic Cases Table & Private Media Storage Bucket
-- Project: cdvqjipovdshikjbccdq
-- Safe & Idempotent (non-destructive DDL)
-- ============================================================================

create extension if not exists pgcrypto;

create table if not exists public.forensic_cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  case_code text not null,
  source text not null default 'dashboard' check (source in ('landing', 'dashboard_media', 'dashboard_scam')),
  modality text not null check (modality in ('image', 'video', 'audio', 'scam')),
  title text not null,
  verdict text not null,
  authenticity_score integer not null check (authenticity_score >= 0 and authenticity_score <= 100),
  confidence_score numeric(5,2) not null default 95.00,
  risk_level text not null check (risk_level in ('low', 'moderate', 'high', 'critical')),
  file_name text,
  file_size text,
  mime_type text,
  sha256_hash text,
  storage_path text,
  input_text text,
  analysis_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_forensic_cases_user_created
  on public.forensic_cases (user_id, created_at desc);

alter table public.forensic_cases enable row level security;
grant select, insert, update, delete on public.forensic_cases to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'forensic_cases' and policyname = 'Users can view their own forensic cases') then
    create policy "Users can view their own forensic cases"
      on public.forensic_cases for select to authenticated
      using ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'forensic_cases' and policyname = 'Users can insert their own forensic cases') then
    create policy "Users can insert their own forensic cases"
      on public.forensic_cases for insert to authenticated
      with check ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'forensic_cases' and policyname = 'Users can update their own forensic cases') then
    create policy "Users can update their own forensic cases"
      on public.forensic_cases for update to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'forensic_cases' and policyname = 'Users can delete their own forensic cases') then
    create policy "Users can delete their own forensic cases"
      on public.forensic_cases for delete to authenticated
      using ((select auth.uid()) = user_id);
  end if;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('forensic-media', 'forensic-media', false, 52428800, array['image/*', 'video/*', 'audio/*', 'application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = 52428800,
      allowed_mime_types = array['image/*', 'video/*', 'audio/*', 'application/pdf'];

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Users can upload own forensic media') then
    create policy "Users can upload own forensic media"
      on storage.objects for insert to authenticated
      with check (bucket_id = 'forensic-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Users can read own forensic media') then
    create policy "Users can read own forensic media"
      on storage.objects for select to authenticated
      using (bucket_id = 'forensic-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Users can update own forensic media') then
    create policy "Users can update own forensic media"
      on storage.objects for update to authenticated
      using (bucket_id = 'forensic-media' and (storage.foldername(name))[1] = (select auth.uid())::text)
      with check (bucket_id = 'forensic-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Users can delete own forensic media') then
    create policy "Users can delete own forensic media"
      on storage.objects for delete to authenticated
      using (bucket_id = 'forensic-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
end $$;
