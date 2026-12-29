-- Niveles de administración y bloqueo de cuentas desactivadas.

-- 1. Marca de superadministrador (su rol sigue siendo 'admin'). Hay como máximo uno.
alter table public.users add column if not exists es_superadmin boolean not null default false;
create unique index if not exists users_un_solo_superadmin on public.users (es_superadmin) where es_superadmin;

-- Líderes de grupo: una cuenta, un joven registrado sin cuenta, o nadie todavía.
-- Sin llave foránea a jovenes: una segunda relación entre grupos y jovenes volvería
-- ambiguas las consultas de la versión publicada. Los jóvenes no se borran.
alter table public.grupos add column if not exists lider_joven_id uuid;
alter table public.grupos alter column lider_id drop not null;
alter table public.grupos drop constraint if exists grupos_un_solo_lider;
alter table public.grupos add constraint grupos_un_solo_lider check (lider_id is null or lider_joven_id is null);
alter table public.users add column if not exists joven_id uuid;
create unique index if not exists users_una_cuenta_por_joven on public.users (joven_id) where joven_id is not null;

-- El registro público no tiene usuario: antes su actividad nunca se guardaba.
alter table public.actividad_usuarios alter column usuario_id drop not null;

-- 2. Una cuenta desactivada no lee ni escribe, aunque su sesión siga viva.
create or replace function public.cuenta_activa()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select not exists (select 1 from public.users where id = auth.uid() and estado <> 'activo');
$$;
revoke execute on function public.cuenta_activa() from public, anon;
grant execute on function public.cuenta_activa() to authenticated;

do $$
declare t record;
begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity and c.relname <> 'users'
  loop
    execute format('drop policy if exists cuenta_activa on public.%I', t.relname);
    execute format(
      'create policy cuenta_activa on public.%I as restrictive for all to authenticated using (public.cuenta_activa()) with check (public.cuenta_activa())',
      t.relname);
  end loop;
end $$;

-- En users la cuenta desactivada todavía lee su propia fila: la app la usa para avisarle.
drop policy if exists cuenta_activa_leer on public.users;
drop policy if exists cuenta_activa_insertar on public.users;
drop policy if exists cuenta_activa_cambiar on public.users;
drop policy if exists cuenta_activa_borrar on public.users;
create policy cuenta_activa_leer on public.users as restrictive for select to authenticated
  using (id = auth.uid() or public.cuenta_activa());
create policy cuenta_activa_insertar on public.users as restrictive for insert to authenticated
  with check (public.cuenta_activa());
create policy cuenta_activa_cambiar on public.users as restrictive for update to authenticated
  using (public.cuenta_activa()) with check (public.cuenta_activa());
create policy cuenta_activa_borrar on public.users as restrictive for delete to authenticated
  using (public.cuenta_activa());

-- 3. Cuentas y grupos se administran solo desde el servidor de la app, que valida los niveles.
drop policy if exists "Admins can update any user" on public.users;
drop policy if exists "Lider can create grupo" on public.grupos;
drop policy if exists "Lider can update own grupo" on public.grupos;

-- Filas de cuentas: solo el servidor las crea o borra.
revoke insert, delete on public.users from anon, authenticated;

create or replace function public.prevent_self_privilege_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- El servidor (service_role) y las conexiones directas no se limitan.
  if auth.uid() is null or auth.role() = 'service_role' then
    return new;
  end if;

  if new.rol is distinct from old.rol
     or new.estado is distinct from old.estado
     or new.id is distinct from old.id
     or new.email is distinct from old.email
     or new.es_superadmin is distinct from old.es_superadmin
     or new.joven_id is distinct from old.joven_id then
    raise exception 'No tienes permisos para cambiar rol, estado, id o email'
      using errcode = '42501';
  end if;

  return new;
end;
$$;
