create table public.compromissos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  serie_id uuid not null default gen_random_uuid(),
  numero int not null default 1,
  descricao text not null check (char_length(trim(descricao)) > 0),
  categoria text not null,
  valor_centavos bigint not null check (valor_centavos > 0),
  primeiro_vencimento date not null,
  vencimento date not null,
  recorrente boolean not null default false,
  total_parcelas int check (total_parcelas > 0),   -- vazio = sem fim
  transacao_id uuid references public.transacoes (id) on delete set null,
  unique (serie_id, numero)
);
alter table public.compromissos enable row level security;
grant select, insert, update, delete on public.compromissos to authenticated;
create policy dono on public.compromissos for all to authenticated
using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id);

create view public.compromissos_situacao with (security_invoker = true) as
select *, case
  when transacao_id is not null then 'Paga'
  when vencimento < (now() at time zone 'America/Fortaleza')::date then 'Atrasada'
  else 'Pendente' end as situacao
from public.compromissos;
grant select on public.compromissos_situacao to authenticated;

create function public.pagar_compromisso(p_id uuid, p_conta uuid, p_forma text)
returns void language plpgsql security invoker set search_path = '' as $$
declare c public.compromissos; t uuid;
begin
  select * into strict c from public.compromissos where id = p_id for update;
  if c.transacao_id is not null then raise exception 'Este compromisso já está pago'; end if;

  insert into public.transacoes (conta_id, tipo, descricao, valor_centavos, categoria, forma_pagamento, data)
  values (p_conta, 'despesa', c.descricao, c.valor_centavos, c.categoria, p_forma,
          (now() at time zone 'America/Fortaleza')::date)
  returning id into t;
  update public.compromissos set transacao_id = t where id = p_id;

  if c.recorrente and (c.total_parcelas is null or c.numero < c.total_parcelas) then
    insert into public.compromissos (serie_id, numero, descricao, categoria, valor_centavos,
      primeiro_vencimento, vencimento, recorrente, total_parcelas)
    values (c.serie_id, c.numero + 1, c.descricao, c.categoria, c.valor_centavos, c.primeiro_vencimento,
      (c.primeiro_vencimento + make_interval(months => c.numero))::date, true, c.total_parcelas)
    on conflict (serie_id, numero) do nothing;
  end if;
end $$;
grant execute on function public.pagar_compromisso to authenticated;
