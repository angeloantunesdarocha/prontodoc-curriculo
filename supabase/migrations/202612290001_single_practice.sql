begin;
create table public.pd_single_practice (
  owner uuid primary key references auth.users(id) on delete cascade,
  attempt uuid unique not null default gen_random_uuid(),
  prompts jsonb not null check (jsonb_typeof(prompts)='array' and jsonb_array_length(prompts)=3),
  scores integer[] not null default '{}' check (cardinality(scores)<=3)
);
alter table public.pd_single_practice enable row level security;
revoke all on public.pd_single_practice from public, anon, authenticated;
-- Only the server can supply the verified owner. Start always resumes the same row.
create function public.pd_step_practice(uid uuid, initial jsonb, session_id uuid, expected integer, score integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare state public.pd_single_practice;
begin
  if initial is not null then
    insert into public.pd_single_practice(owner,prompts) values(uid, initial)
    on conflict(owner) do nothing;
    select * into strict state from public.pd_single_practice where owner=uid;
  else
    update public.pd_single_practice p set scores=array_append(p.scores,score)
      where p.owner=uid and p.attempt=session_id and expected between 0 and 2
      and cardinality(p.scores)=expected and score between 0 and 100
      returning * into state;
    if not found then return null; end if;
  end if;
  return jsonb_build_object('id',state.attempt,'questions',state.prompts,'scores',state.scores);
end $$;
revoke all on function public.pd_step_practice(uuid,jsonb,uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.pd_step_practice(uuid,jsonb,uuid,integer,integer) to service_role;
commit;
