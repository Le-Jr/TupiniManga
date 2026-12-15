-- Changing Library — esquema do Supabase.
-- Cole este arquivo inteiro em: Supabase > SQL Editor > New query > Run.
-- Pode ser executado de novo sem perder dados.

create sequence if not exists public.records_seq;

-- Um registro por coleção, volume, gasto extra, orçamento ou preferências.
-- `updated_at` é o relógio do aparelho (ms) e decide qual cópia vence;
-- `seq` é o cursor do servidor, usado para baixar só o que mudou.
create table if not exists public.records (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  kind text not null,
  data jsonb not null,
  updated_at bigint not null,
  deleted boolean not null default false,
  seq bigint not null default 0,
  primary key (user_id, id)
);
create index if not exists records_user_seq on public.records (user_id, seq);

-- security definer: quem usa o app não tem acesso direto à sequência.
create or replace function public.records_lww() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Uma cópia mais antiga nunca sobrescreve uma mais nova.
  if tg_op = 'UPDATE' and new.updated_at <= old.updated_at then
    return null;
  end if;
  -- Gravações da mesma conta em fila: o cursor nunca pula uma linha.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  new.seq := nextval('public.records_seq');
  return new;
end $$;

drop trigger if exists records_lww on public.records;
create trigger records_lww before insert or update on public.records
  for each row execute function public.records_lww();

-- Cada pessoa só enxerga e altera a própria biblioteca.
alter table public.records enable row level security;
revoke all on public.records from anon;
grant select, insert, update on public.records to authenticated;

drop policy if exists records_read on public.records;
create policy records_read on public.records
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists records_insert on public.records;
create policy records_insert on public.records
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists records_update on public.records;
create policy records_update on public.records
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Fotos de capa: pasta privada por pessoa (<user_id>/<foto>.jpg).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('covers', 'covers', false, 5242880, array['image/jpeg'])
  on conflict (id) do nothing;

drop policy if exists covers_own on storage.objects;
create policy covers_own on storage.objects
  for all to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Atualização em tempo real entre aparelhos.
do $$ begin
  alter publication supabase_realtime add table public.records;
exception when duplicate_object then null; end $$;
