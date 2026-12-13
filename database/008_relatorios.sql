-- Todo movimento que é receita ou despesa (pagamento de fatura fica de fora).
create view public.movimentos with (security_invoker = true) as
  select tipo, categoria, valor_centavos, data from public.transacoes
  union all
  select 'despesa', categoria, total_centavos, data from public.compras_cartao;

create view public.relatorio_mensal with (security_invoker = true) as
  select to_char(data, 'YYYY-MM') as mes,
    coalesce(sum(valor_centavos) filter (where tipo = 'receita'), 0)::bigint as receitas,
    coalesce(sum(valor_centavos) filter (where tipo = 'despesa'), 0)::bigint as despesas
  from public.movimentos group by 1;

create view public.gastos_categoria with (security_invoker = true) as
  select to_char(data, 'YYYY-MM') as mes, categoria, sum(valor_centavos)::bigint as total
  from public.movimentos where tipo = 'despesa' group by 1, 2;

grant select on public.movimentos, public.relatorio_mensal, public.gastos_categoria to authenticated;
