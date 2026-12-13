alter table public.contas add column guardado boolean not null default false;

create function public.total_guardado()
returns bigint language sql stable security invoker set search_path = '' as $$
  select coalesce(sum(s.saldo_atual_centavos), 0)::bigint
  from public.contas_saldos s
  join public.contas c on c.id = s.id
  where c.guardado
$$;
grant execute on function public.total_guardado to authenticated;
