create table public.metas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (char_length(trim(nome)) > 0),
  alvo_centavos bigint not null check (alvo_centavos > 0),
  acumulado_centavos bigint not null default 0 check (acumulado_centavos >= 0),
  prazo date not null,
  descricao text,
  criado_em timestamptz not null default now()
);
alter table public.metas enable row level security;
grant select, insert, update, delete on public.metas to authenticated;
create policy dono on public.metas for all to authenticated
using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id);

create view public.metas_progresso with (security_invoker = true) as
select m.*, f.falta_centavos,
  ceil(f.falta_centavos::numeric / greatest(1,
    (extract(year from m.prazo) - extract(year from h.hoje)) * 12
    + extract(month from m.prazo) - extract(month from h.hoje)))::bigint as por_mes_centavos,
  m.prazo < h.hoje and f.falta_centavos > 0 as vencida
from public.metas m
cross join (select (now() at time zone 'America/Fortaleza')::date as hoje) h
cross join lateral (select greatest(m.alvo_centavos - m.acumulado_centavos, 0) as falta_centavos) f;
grant select on public.metas_progresso to authenticated;

-- Soma no banco (valor negativo retira), sem depender do que está na tela.
create function public.guardar_na_meta(p_id uuid, p_valor bigint)
returns void language sql security invoker set search_path = '' as $$
  update public.metas set acumulado_centavos = acumulado_centavos + p_valor where id = p_id
$$;
grant execute on function public.guardar_na_meta to authenticated;
