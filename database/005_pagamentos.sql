create table public.pagamentos_fatura (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid(),
  cartao_id uuid not null,
  conta_id uuid not null,
  vencimento date not null,
  valor_centavos bigint not null default 0,
  data date not null default (now() at time zone 'America/Fortaleza')::date,
  foreign key (cartao_id, usuario_id) references public.cartoes (id, usuario_id),
  foreign key (conta_id, usuario_id) references public.contas (id, usuario_id)
);
alter table public.pagamentos_fatura enable row level security;
grant select, insert, update, delete on public.pagamentos_fatura to authenticated;
create policy dono on public.pagamentos_fatura for all to authenticated
using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id);

alter table public.parcelas add column pagamento_id uuid references public.pagamentos_fatura (id);

create function public.pagar_fatura(p_cartao uuid, p_vencimento date, p_conta uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare novo uuid; total bigint;
begin
  insert into public.pagamentos_fatura (cartao_id, conta_id, vencimento)
  values (p_cartao, p_conta, p_vencimento) returning id into novo;
  with pagas as (
    update public.parcelas p set paga = true, pagamento_id = novo
    from public.compras_cartao k
    where k.id = p.compra_id and k.cartao_id = p_cartao and p.vencimento = p_vencimento and not p.paga
    returning p.valor_centavos)
  select sum(valor_centavos) into total from pagas;
  if total is null then raise exception 'Não há valor em aberto nesta fatura'; end if;
  update public.pagamentos_fatura set valor_centavos = total where id = novo;
end $$;

create function public.estornar_pagamento(p_id uuid)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  update public.parcelas set paga = false, pagamento_id = null where pagamento_id = p_id;
  delete from public.pagamentos_fatura where id = p_id;
end $$;
grant execute on function public.pagar_fatura, public.estornar_pagamento to authenticated;

-- Compra com parcela paga não pode ser apagada: o histórico ficaria errado.
create function public.proteger_parcela_paga() returns trigger language plpgsql as $$
begin
  if old.paga then raise exception 'Estorne o pagamento antes de excluir a compra'; end if;
  return old;
end $$;
create trigger parcela_paga before delete on public.parcelas
for each row execute function public.proteger_parcela_paga();

create or replace function public.resumo_financeiro(inicio_mes date)
returns table (saldo bigint, receitas_mes bigint, despesas_mes bigint,
               receitas_total bigint, despesas_total bigint)
language sql stable security invoker set search_path = '' as $$
  with m as (  -- movimentos que são receita ou despesa
    select tipo, valor_centavos as v, data from public.transacoes
    union all
    select 'despesa', total_centavos, data from public.compras_cartao
  ), t as (
    select
      coalesce(sum(v) filter (where tipo = 'receita'), 0)::bigint as rt,
      coalesce(sum(v) filter (where tipo = 'despesa'), 0)::bigint as dt,
      coalesce(sum(v) filter (where tipo = 'receita' and data >= inicio_mes and data < inicio_mes + interval '1 month'), 0)::bigint as rm,
      coalesce(sum(v) filter (where tipo = 'despesa' and data >= inicio_mes and data < inicio_mes + interval '1 month'), 0)::bigint as dm
    from m
  )
  -- o saldo usa o dinheiro que saiu da conta: transações e pagamentos de fatura
  select (select coalesce(sum(saldo_inicial_centavos), 0) from public.contas)::bigint
       + (select coalesce(sum(case when tipo = 'receita' then valor_centavos else -valor_centavos end), 0) from public.transacoes)::bigint
       - (select coalesce(sum(valor_centavos), 0) from public.pagamentos_fatura)::bigint,
       rm, dm, rt, dt
  from t
$$;
