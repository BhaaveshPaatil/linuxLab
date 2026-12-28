begin;
create table public.linuxlab_progress (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision uuid not null,
 generation uuid not null,
 stats jsonb not null check (jsonb_typeof(stats) = 'object' and octet_length(stats::text) <= 262144)
);
alter table public.linuxlab_progress enable row level security;
revoke all on public.linuxlab_progress from public, anon, authenticated;
grant select, insert, update on public.linuxlab_progress to authenticated;
create policy own_learning on public.linuxlab_progress for all to authenticated
 using ((select auth.uid()) = user_id)
 with check ((select auth.uid()) = user_id);
commit;
