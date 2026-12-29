begin;
-- Apply only at cutover. Orders already issued keep their original replay rights.
create table public.pd_practice_legacy as
 select reference from public.pd_account_orders where plan in ('interview','journey','vacancy');
alter table public.pd_practice_legacy add primary key(reference);
create table public.pd_paid_practice(
 id uuid primary key default gen_random_uuid(),
 ref text not null references public.pd_account_orders(reference),
 slot int not null check(slot between 1 and 3),
 questions jsonb not null check(jsonb_array_length(questions) in (12,20)),
 scores int[] not null default '{}' check(cardinality(scores)<=jsonb_array_length(questions)),
 unique(ref,slot)
);
alter table public.pd_paid_practice enable row level security;
alter table public.pd_practice_legacy enable row level security;
revoke all on public.pd_paid_practice, public.pd_practice_legacy from public,anon,authenticated;
create function public.pd_paid_step(uid uuid, env text, initial jsonb, sid uuid, pos int, grade int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 refs text[]; item public.pd_paid_practice; chosen text; n integer; remaining integer;
begin
 perform pg_advisory_xact_lock(hashtextextended(uid::text,42));
 select array_agg(o.reference) into refs from public.pd_account_orders o
 where o.owner=uid and o.environment=env and o.plan in ('interview','journey','vacancy')
 and exists(select from public.pd_payment_attempts a where a.reference=o.reference and a.environment=env and a.state='approved');
 if refs is null then return null; end if;
 if exists(select from public.pd_practice_legacy where reference=any(refs)) then
   return jsonb_build_object('legacy',true);
 end if;
 if initial is not null then
   select * into item from public.pd_paid_practice where ref=any(refs) and cardinality(scores)<jsonb_array_length(questions) limit 1;
   if not found then
     select o.reference,s into chosen,n from public.pd_account_orders o
      cross join lateral generate_series(1,case when o.plan='journey' then 3 else 1 end) s
      where o.reference=any(refs) and not exists(select from public.pd_paid_practice p where p.ref=o.reference and p.slot=s)
      order by o.created_at,o.reference,s limit 1;
     if not found then return jsonb_build_object('exhausted',true); end if;
     if jsonb_array_length(initial) is distinct from 20 then return null; end if;
     insert into public.pd_paid_practice(ref,slot,questions) values(chosen,n,initial) returning * into item;
   end if;
 else
   update public.pd_paid_practice set scores=array_append(scores,grade)
   where ref=any(refs) and id=sid and cardinality(scores)=pos and pos>=0 and pos<jsonb_array_length(questions) and grade between 0 and 100
   returning * into item;
   if not found then return null; end if;
 end if;
 select sum(case when plan='journey' then 3 else 1 end) -
 (select count(*) from public.pd_paid_practice where ref=any(refs)) into remaining
 from public.pd_account_orders where reference=any(refs);
 return jsonb_build_object('id',item.id,'questions',item.questions,'scores',item.scores,'remaining',remaining);
end $$;
revoke all on function public.pd_paid_step(uuid,text,jsonb,uuid,int,int) from public,anon,authenticated;
grant execute on function public.pd_paid_step(uuid,text,jsonb,uuid,int,int) to service_role;
commit;
