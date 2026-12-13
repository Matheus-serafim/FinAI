alter table public.contas add constraint contas_id_usuario_unico unique (id, usuario_id);

create table public.transacoes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conta_id uuid not null,
  tipo text not null check (tipo in ('receita', 'despesa')),
  descricao text not null check (char_length(trim(descricao)) > 0),
  valor_centavos bigint not null check (valor_centavos > 0),
  categoria text not null,
  forma_pagamento text not null,
  data date not null,
  observacoes text,
  criado_em timestamptz not null default now(),
  -- impede usar a conta de outro usuário
  foreign key (conta_id, usuario_id) references public.contas (id, usuario_id)
);

alter table public.transacoes enable row level security;
grant select, insert, update, delete on public.transacoes to authenticated;

create policy "dono acessa suas transacoes"
on public.transacoes for all to authenticated
using ((select auth.uid()) = usuario_id)
with check ((select auth.uid()) = usuario_id);
