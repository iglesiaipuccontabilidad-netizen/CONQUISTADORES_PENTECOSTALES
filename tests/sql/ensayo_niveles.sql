-- Ensayo: se ejecuta DESPUÉS de la migración, en la misma consulta. Termina en
-- "raise exception", así que no queda ningún cambio guardado.
do $$
declare
  a uuid; b uuid; g uuid;
  total int; desactivado_jov int; desactivado_users int; reactivarse int := 0;
  lider_ve int; lider_del_grupo int; lider_crea text := 'PERMITIDO';
  admin_ve int; admin_cambia_rol int := 0; admin_super text := 'PERMITIDO'; dos_super text := 'PERMITIDO';
  admin_inserta text := 'PERMITIDO'; admin_borra text := 'PERMITIDO'; lider_cambia_grupo int := 0;
begin
  select id into a from public.users where exists (select 1 from public.grupos x where x.lider_id = users.id) limit 1;
  select id into b from public.users where id <> a limit 1;
  select id into g from public.grupos where lider_id = a limit 1;
  select count(*) into total from public.jovenes;

  -- Cuenta desactivada
  update public.users set estado = 'inactivo' where id = a;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', a::text, true);
  set local role authenticated;
  select count(*) into desactivado_jov from public.jovenes;
  select count(*) into desactivado_users from public.users;
  update public.users set estado = 'activo' where id = a;
  get diagnostics reactivarse = row_count;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);

  -- Líder activo
  update public.users set estado = 'activo', rol = 'lider' where id = a;
  select count(*) into lider_del_grupo from public.jovenes where grupo_id in (select id from public.grupos where lider_id = a);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', a::text, true);
  set local role authenticated;
  select count(*) into lider_ve from public.jovenes;
  begin
    insert into public.grupos (nombre, lider_id) values ('ensayo', a);
  exception when insufficient_privilege then lider_crea := 'BLOQUEADO';
  end;
  update public.grupos set estado = 'inactivo' where id = g;
  get diagnostics lider_cambia_grupo = row_count;
  reset role;

  -- Administrador activo
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  update public.users set rol = 'admin' where id = a;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', a::text, true);
  set local role authenticated;
  select count(*) into admin_ve from public.jovenes;
  update public.users set rol = 'lider' where id = b;
  get diagnostics admin_cambia_rol = row_count;
  begin
    update public.users set es_superadmin = true where id = a;
  exception when insufficient_privilege then admin_super := 'BLOQUEADO';
  end;
  begin
    insert into public.users (id, email, nombre_completo, rol) values (gen_random_uuid(), 'ensayo@x.co', 'ensayo', 'admin');
  exception when insufficient_privilege then admin_inserta := 'BLOQUEADO';
  end;
  begin
    delete from public.users where id = b;
  exception when insufficient_privilege then admin_borra := 'BLOQUEADO';
  end;
  reset role;

  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  update public.users set es_superadmin = true where id = a;
  begin
    update public.users set es_superadmin = true where id = b;
  exception when unique_violation then dos_super := 'BLOQUEADO';
  end;

  raise exception 'RESULTADO_ENSAYO total=% desactivado(jovenes=%, users=%, reactivarse=%) lider(ve=% de_su_grupo=% crear_grupo=%) admin(ve=% cambia_rol_ajeno=% marcarse_super=% insertar_cuenta=% borrar_cuenta=%) lider_cambia_grupo=% segundo_super=%',
    total, desactivado_jov, desactivado_users, reactivarse, lider_ve, lider_del_grupo, lider_crea, admin_ve, admin_cambia_rol, admin_super, admin_inserta, admin_borra, lider_cambia_grupo, dos_super;
end $$;
