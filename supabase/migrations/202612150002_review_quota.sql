create table public.pd_ai_usage (
 bucket timestamptz not null, subject text not null, hits integer not null,
 primary key(bucket,subject)
);
alter table public.pd_ai_usage enable row level security;
revoke all on public.pd_ai_usage from public,anon,authenticated;
grant select,insert,update,delete on public.pd_ai_usage to service_role;

create function public.reserve_pd_review(subject_hash text, trial boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
declare
 h timestamptz := date_trunc('hour',now());
 prefix text := case when trial then 'trial:' else 'premium:' end;
begin
 if subject_hash is null or subject_hash !~ '^[a-f0-9]{64}$' or trial is null then return false; end if;
 perform pg_advisory_xact_lock(72301521);
 delete from public.pd_ai_usage where bucket < h - interval '24 hours';
 if exists(select from public.pd_ai_usage where bucket=h and
 ((subject=prefix||subject_hash and hits >= (case when trial then 9 else 12 end))
 or (subject=prefix||'all' and hits>=60))) then return false; end if;
 insert into public.pd_ai_usage as u values(h,prefix||subject_hash,1),(h,prefix||'all',1)
 on conflict(bucket,subject) do update set hits=u.hits+1;
 return true;
end $$;
revoke all on function public.reserve_pd_review(text,boolean) from public,anon,authenticated;
grant execute on function public.reserve_pd_review(text,boolean) to service_role;
