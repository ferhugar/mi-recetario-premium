-- Execute in the private SQL editor of your Supabase project.
-- First add the two confirmed users in Authentication > Users.
-- Replace the two UUID placeholders with their User IDs.
create table if not exists public.recetario_members (
 user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.recetario_members enable row level security;
revoke all on public.recetario_members from anon, authenticated;
grant select on public.recetario_members to authenticated;
create policy "Member reads own entry" on public.recetario_members
 for select to authenticated using (user_id = (select auth.uid()));
insert into public.recetario_members (user_id) values
 ('REPLACE_WITH_FIRST_USER_UUID'::uuid),
 ('REPLACE_WITH_SECOND_USER_UUID'::uuid)
 on conflict do nothing;
create table if not exists public.recetario_records (
 id text primary key check (length(id) <= 120),
 kind text not null check (kind in ('recipe','shop','plan')),
 payload jsonb not null check (jsonb_typeof(payload)='object' AND octet_length(payload::text)<=1000000),
 updated_at timestamptz not null default now()
);
alter table public.recetario_records enable row level security;
revoke all on public.recetario_records from anon, authenticated;
grant select,insert,update,delete on public.recetario_records to authenticated;
create policy "Family reads records" on public.recetario_records for select to authenticated
 using (exists(select 1 from public.recetario_members where user_id=(select auth.uid())));
create policy "Family adds records" on public.recetario_records for insert to authenticated
 with check (exists(select 1 from public.recetario_members where user_id=(select auth.uid())));
create policy "Family edits records" on public.recetario_records for update to authenticated
 using (exists(select 1 from public.recetario_members where user_id=(select auth.uid())))
 with check (exists(select 1 from public.recetario_members where user_id=(select auth.uid())));
create policy "Family removes records" on public.recetario_records for delete to authenticated
 using (exists(select 1 from public.recetario_members where user_id=(select auth.uid())));
