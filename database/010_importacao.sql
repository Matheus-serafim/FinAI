-- Guarda o identificador do banco para não importar o mesmo lançamento duas vezes.
alter table public.transacoes add column id_externo text;
alter table public.transacoes add constraint transacoes_importacao_unica
  unique (usuario_id, conta_id, id_externo);
