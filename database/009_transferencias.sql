create table public.transferencias (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid(),
  origem_id uuid not null,
  destino_id uuid not null,
  valor_centavos bigint not null check (valor_centavos > 0),
  data date not null default (now() at time zone 'America/Fortaleza')::date,
  check (origem_id <> destino_id),
  foreign key (origem_id, usuario_id) references public.contas (id, usuario_id),
  foreign key (destino_id, usuario_id) references public.contas (id, usuario_id)
);
alter table public.transferencias enable row level security;
grant select, insert, update, delete on public.transferencias to authenticated;
create policy dono on public.transferencias for all to authenticated
using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id);

create view public.contas_saldos with (security_invoker = true) as
select c.*, (c.saldo_inicial_centavos
  + coalesce((select sum(case when tipo = 'receita' then valor_centavos else -valor_centavos end)
              from public.transacoes t where t.conta_id = c.id), 0)
  - coalesce((select sum(valor_centavos) from public.pagamentos_fatura p where p.conta_id = c.id), 0)
  + coalesce((select sum(valor_centavos) from public.transferencias where destino_id = c.id), 0)
  - coalesce((select sum(valor_centavos) from public.transferencias where origem_id = c.id), 0)
)::bigint as saldo_atual_centavos
from public.contas c;
grant select on public.contas_saldos to authenticated;
