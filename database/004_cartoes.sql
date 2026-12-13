create table public.cartoes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (char_length(trim(nome)) > 0),
  limite_centavos bigint not null check (limite_centavos > 0),
  dia_fechamento int not null check (dia_fechamento between 1 and 28),
  dia_vencimento int not null check (dia_vencimento between 1 and 28),
  unique (id, usuario_id)
);
create table public.compras_cartao (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid(),
  cartao_id uuid not null,
  descricao text not null check (char_length(trim(descricao)) > 0),
  categoria text not null,
  data date not null,
  total_centavos bigint not null check (total_centavos > 0),
  num_parcelas int not null check (num_parcelas between 1 and 48),
  unique (id, usuario_id),
  foreign key (cartao_id, usuario_id) references public.cartoes (id, usuario_id)
);
create table public.parcelas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid(),
  compra_id uuid not null,
  numero int not null,
  valor_centavos bigint not null,
  vencimento date not null,
  paga boolean not null default false,
  foreign key (compra_id, usuario_id) references public.compras_cartao (id, usuario_id) on delete cascade
);

do $$ declare t text; begin
  foreach t in array array['cartoes','compras_cartao','parcelas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy dono on public.%I for all to authenticated using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id)', t);
  end loop;
end $$;

-- Grava a compra e as parcelas de uma vez: ou tudo, ou nada.
create function public.registrar_compra(p_cartao uuid, p_descricao text, p_categoria text,
  p_data date, p_total bigint, p_parcelas int)
returns void language plpgsql security invoker set search_path = '' as $$
declare c public.cartoes; compra uuid; mes date; primeiro date;
begin
  select * into strict c from public.cartoes where id = p_cartao;
  mes := date_trunc('month', p_data)::date;
  -- compra no dia do fechamento (ou depois) vai para a próxima fatura
  if extract(day from p_data) >= c.dia_fechamento then mes := (mes + interval '1 month')::date; end if;
  if c.dia_vencimento <= c.dia_fechamento then mes := (mes + interval '1 month')::date; end if;
  primeiro := mes + (c.dia_vencimento - 1);

  insert into public.compras_cartao (cartao_id, descricao, categoria, data, total_centavos, num_parcelas)
  values (p_cartao, p_descricao, p_categoria, p_data, p_total, p_parcelas) returning id into compra;

  -- os centavos que sobram da divisão ficam na primeira parcela
  insert into public.parcelas (compra_id, numero, valor_centavos, vencimento)
  select compra, n, p_total / p_parcelas + case when n = 1 then p_total % p_parcelas else 0 end,
         (primeiro + make_interval(months => n - 1))::date
  from generate_series(1, p_parcelas) n;
end $$;
grant execute on function public.registrar_compra to authenticated;

create view public.cartoes_resumo with (security_invoker = true) as
select c.*, c.limite_centavos - coalesce((
  select sum(p.valor_centavos) from public.parcelas p
  join public.compras_cartao k on k.id = p.compra_id
  where k.cartao_id = c.id and not p.paga), 0)::bigint as disponivel_centavos
from public.cartoes c;

create view public.faturas with (security_invoker = true) as
select c.id as cartao_id, p.vencimento, sum(p.valor_centavos)::bigint as total_centavos,
  (now() at time zone 'America/Fortaleza')::date >=
    (date_trunc('month', p.vencimento)
     - case when c.dia_vencimento <= c.dia_fechamento then interval '1 month' else interval '0' end
    )::date + (c.dia_fechamento - 1) as fechada
from public.parcelas p
join public.compras_cartao k on k.id = p.compra_id
join public.cartoes c on c.id = k.cartao_id
where not p.paga
group by c.id, p.vencimento;

grant select on public.cartoes_resumo, public.faturas to authenticated;
