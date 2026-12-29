-- Las mismas escrituras que hace la app, contra el esquema real. Se ejecuta DESPUÉS
-- de la migración en la misma consulta; termina en "raise exception": no guarda nada.
do $$
declare admin_id uuid; joven uuid; cuenta_joven uuid; g uuid; n int;
begin
  select id into admin_id from public.users where rol = 'admin' limit 1;
  -- Registro público
  insert into public.jovenes (nombre_completo, fecha_nacimiento, celular, edad, grupo_id, estado, bautizado, sellado, servidor, simpatizante, direccion, consentimiento_datos_personales, created_at)
    values ('Ensayo Registro', '2008-01-01', '3000000001', 18, null, 'activo', false, false, false, false, null, true, now()) returning id into joven;
  insert into public.actividad_usuarios (accion, tabla_afectada, registro_id, detalles, usuario_id, created_at)
    values ('CREATE', 'jovenes', joven, '{"mensaje":"ensayo"}', null, now());
  -- Grupo con líder joven, grupo sin líder y grupo con líder con cuenta
  insert into public.grupos (nombre, lider_joven_id, lider_id, created_by) values ('Ensayo joven', joven, null, admin_id) returning id into g;
  insert into public.grupos (nombre, created_by) values ('Ensayo sin lider', admin_id);
  insert into public.grupos (nombre, lider_id, created_by) values ('Ensayo cuenta', admin_id, admin_id);
  update public.grupos set updated_by = admin_id, descripcion = 'x' where id = g;
  -- Alta de una cuenta para ese joven (auth crea la fila con el disparador) y traspaso
  cuenta_joven := gen_random_uuid();
  insert into auth.users (id, instance_id, aud, role, email) values (cuenta_joven, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ensayo-lider@example.invalid');
  insert into public.users (id, email, nombre_completo, rol, estado, joven_id) values (cuenta_joven, 'ensayo-lider@example.invalid', 'Ensayo', 'lider', 'activo', joven)
    on conflict (id) do update set rol = excluded.rol, joven_id = excluded.joven_id, nombre_completo = excluded.nombre_completo;
  update public.grupos set lider_id = cuenta_joven, lider_joven_id = null where lider_joven_id = joven;
  get diagnostics n = row_count;
  insert into public.actividad_usuarios (usuario_id, accion, tabla_afectada, registro_id, detalles) values (admin_id, 'CREATE', 'users', cuenta_joven, null);
  insert into public.actividad_usuarios (usuario_id, accion, tabla_afectada, registro_id, detalles) values (admin_id, 'UPDATE', 'users', cuenta_joven, '{"rol":"lider"}');
  raise exception 'ESCRITURAS_OK traspasados=%', n;
end $$;
