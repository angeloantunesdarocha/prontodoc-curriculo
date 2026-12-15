create table public.career_workspace (
 owner uuid primary key references auth.users on delete cascade,
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=3000000)
);
alter table public.career_workspace enable row level security;
revoke all on public.career_workspace from anon, public, authenticated;
grant select, insert, update on public.career_workspace to authenticated;
create policy own_workspace on public.career_workspace for all to authenticated
 using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
