create or replace function public.resumo_financeiro(inicio_mes date)
returns table (saldo bigint, receitas_mes bigint, despesas_mes bigint,
               receitas_total bigint, despesas_total bigint)
language sql stable
security invoker          -- respeita o RLS de quem chama
set search_path = ''
as $$
  with t as (
    select
      coalesce(sum(valor_centavos) filter (where tipo = 'receita'), 0)::bigint as rt,
      coalesce(sum(valor_centavos) filter (where tipo = 'despesa'), 0)::bigint as dt,
      coalesce(sum(valor_centavos) filter (where tipo = 'receita'
        and data >= inicio_mes and data < inicio_mes + interval '1 month'), 0)::bigint as rm,
      coalesce(sum(valor_centavos) filter (where tipo = 'despesa'
        and data >= inicio_mes and data < inicio_mes + interval '1 month'), 0)::bigint as dm
    from public.transacoes
  )
  select (select coalesce(sum(saldo_inicial_centavos), 0)::bigint from public.contas) + rt - dt,
         rm, dm, rt, dt
  from t
$$;

grant execute on function public.resumo_financeiro(date) to authenticated;
