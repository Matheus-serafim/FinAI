create table public.contas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  nome text not null check (char_length(trim(nome)) > 0),
  saldo_inicial_centavos bigint not null default 0,
  criado_em timestamptz not null default now()
);

alter table public.contas enable row level security;

grant select, insert, update, delete on public.contas to authenticated;

create policy "dono acessa suas contas"
on public.contas
for all
to authenticated
using ((select auth.uid()) = usuario_id)
with check ((select auth.uid()) = usuario_id);