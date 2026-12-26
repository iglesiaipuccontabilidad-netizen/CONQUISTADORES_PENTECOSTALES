-- Endurece permisos detectados en la auditoría de seguridad (2026-12-26).
--
-- 1. Un usuario sin rol admin ya no puede cambiar su propio rol, estado,
--    id o email (antes la política "Users can update own profile" permitía
--    que cualquier usuario se asignara rol = 'admin').
-- 2. Un líder solo ve los jóvenes de los grupos que lidera (antes la
--    política "Admins and leaders can view all jovenes" le mostraba todos).
--    El admin sigue viendo todos por "Admins can manage all jovenes".
-- 3. Las funciones SECURITY DEFINER internas ya no se pueden ejecutar sin
--    sesión vía /rest/v1/rpc. is_admin conserva EXECUTE para
--    `authenticated` porque las políticas de `users` la usan.

-- ---------------------------------------------------------------------------
-- 1. Bloquear cambios de rol/estado/id/email hechos por no-admins
-- ---------------------------------------------------------------------------
create or replace function public.prevent_self_privilege_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- service_role y conexiones directas (sin usuario de JWT) no se limitan:
  -- las Edge Functions y rutas del servidor ya validan permisos.
  if auth.uid() is null or auth.role() = 'service_role' then
    return new;
  end if;

  if public.is_admin(auth.uid()) then
    return new;
  end if;

  if new.rol is distinct from old.rol
     or new.estado is distinct from old.estado
     or new.id is distinct from old.id
     or new.email is distinct from old.email then
    raise exception 'No tienes permisos para cambiar rol, estado, id o email'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke execute on function public.prevent_self_privilege_change() from public, anon, authenticated;

drop trigger if exists trigger_users_prevent_privilege_change on public.users;
create trigger trigger_users_prevent_privilege_change
  before update on public.users
  for each row
  execute function public.prevent_self_privilege_change();

-- ---------------------------------------------------------------------------
-- 2. Líderes: solo jóvenes de sus propios grupos
-- ---------------------------------------------------------------------------
-- Quedan vigentes:
--   "Admins can manage all jovenes"          (admin: todo)
--   "Admins can view jovenes without grupo"  (admin: sin grupo)
--   "Users can view jovenes from their grupo" (líder: sus grupos)
drop policy if exists "Admins and leaders can view all jovenes" on public.jovenes;

-- ---------------------------------------------------------------------------
-- 3. Funciones SECURITY DEFINER: sin acceso anónimo
-- ---------------------------------------------------------------------------
revoke execute on function public.log_activity(uuid, character varying, character varying, uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.log_deletion(uuid, character varying, uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_admin(uuid) from public, anon;
grant execute on function public.is_admin(uuid) to authenticated;
