-- Preserve legacy prontodoc_orders. Never infer ownership from an email.
create table public.pd_account_orders (
  reference text primary key,
  owner uuid not null references auth.users(id) on delete restrict,
  environment text not null check (environment in ('preview','production')),
  seller text not null,
  plan text not null check (plan in ('pdf','versions','kit','interview','vacancy','journey')),
  cents integer not null check (cents > 0),
  created_at timestamptz not null default now()
);
create index pd_orders_owner on public.pd_account_orders(owner,environment,created_at desc);
create table public.pd_payment_attempts (
  environment text not null,
  payment text not null,
  reference text not null references public.pd_account_orders(reference),
  state text not null,
  changed_at timestamptz not null,
  primary key (environment,payment)
);
create index pd_attempt_order on public.pd_payment_attempts(reference);
alter table public.pd_account_orders enable row level security;
alter table public.pd_payment_attempts enable row level security;
revoke all on public.pd_account_orders,public.pd_payment_attempts from public,anon,authenticated;
grant select,insert on public.pd_account_orders to service_role;
grant select,insert,update on public.pd_payment_attempts to service_role;
-- Server-only reads prevent exposing test purchases through the public API.
create function public.pd_record_attempt(env text, pid text, ref text, outcome text, updated timestamptz)
returns void language sql security invoker set search_path = '' as $$
  insert into public.pd_payment_attempts as a(environment,payment,reference,state,changed_at)
  select env,pid,ref,outcome,updated from public.pd_account_orders
  where reference=ref and environment=env
  on conflict(environment,payment) do update set state=excluded.state, changed_at=excluded.changed_at
  where a.reference=excluded.reference and
    (a.changed_at < excluded.changed_at or
     (a.changed_at=excluded.changed_at and excluded.state <> 'approved'));
$$;
revoke all on function public.pd_record_attempt(text,text,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.pd_record_attempt(text,text,text,text,timestamptz) to service_role;
