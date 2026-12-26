# Pantalla Usuarios — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tres niveles (superadministrador, administrador del comité, líder de subgrupo) administrados desde la app, y líderes que puedan armar su subgrupo.

**Architecture:** Rutas de Next.js con `exigirUsuario` y `service_role`, con las reglas puras en `lib/usuarios.ts`. Las pantallas siguen el patrón de Grupos (hook con React Query + formulario). Una migración hace que la base rechace cuentas desactivadas.

**Tech Stack:** Next.js 16.5, React 19, Supabase (`auth.admin`), React Query, React Hook Form + Zod, `node --test` (Node 22, sin dependencias nuevas).

**Spec:** `docs/superpowers/specs/2026-12-26-pantalla-usuarios-design.md`

## Global Constraints

- Textos de interfaz y errores en español; usar `responderError` / `errorInterno`.
- Sin dependencias nuevas.
- Superadministrador = `users.es_superadmin = true` con `rol = 'admin'`; hay uno solo. Ningún correo ni id de cuenta se escribe en el repositorio.
- Etiquetas: "Superadministrador", "Administrador del comité", "Líder de subgrupo".
- La contraseña temporal no se guarda ni se imprime en registros.
- `app_metadata.debe_cambiar_contrasena` es la única marca de cambio obligatorio.
- Contraseña nueva: mínimo 8 caracteres (`nuevaContrasenaSchema`).
- Nada se aplica en Supabase ni se fusiona sin permiso del dueño.
- Los errores de lint existentes no aumentan; `tsc --noEmit` y `next build` pasan.

## Review Focus

1. Correo que ya existe al crear → "Ya hay una cuenta con ese correo", sin tocar la cuenta existente (tarea 2).
2. La cuenta se crea en Auth pero falla guardar nombre/rol → se borra la cuenta de Auth, para poder reintentar (tarea 2).
3. Traspaso de un grupo a quien ya lidera otro con el mismo nombre → 400 `GRUPO_REPETIDO` y no cambia nada (tarea 3).
4. El admin cierra la ventana sin copiar la contraseña → puede generar otra desde Editar (tarea 5).
5. Dos líderes agregan al mismo joven sin grupo → solo el primero; el segundo lo recibe en `rechazados` (tarea 6).

---

### Task 1: Reglas de usuarios

**Files:** Create `lib/usuarios.ts`, `tests/unit/usuarios.test.mjs`; Modify `package.json` (scripts `"test": "node --test tests/unit/"`, `"test:api": "node --test tests/api/"`)

**Interfaces — Produces** (sin imports en tiempo de ejecución, solo `import type`):
- `type RolAsignable = 'admin' | 'lider' | 'usuario'`
- `generarContrasenaTemporal(): string` — 12 caracteres con `crypto.getRandomValues`, alfabeto sin `0 O 1 l I`, al menos una mayúscula, una minúscula y un número.
- `validarAlta(d: Record<string, unknown>): { error: string } | { error: null; campos: { nombre_completo: string; email: string; rol: 'admin' | 'lider' } }`
- `type Cuenta = { id: string; rol: string; es_superadmin: boolean }`
- `puedeAdministrar(actor: Cuenta, objetivo: Cuenta): boolean`
- `rolesQuePuedeDar(actor: Cuenta): RolAsignable[]`
- `errorDeCambio(actor: Cuenta, objetivo: Cuenta, cambios: { rol?: string; estado?: string }): string | null`
- `gruposSinRelevo(liderados: string[], nuevo: { rol: string; estado: string }, traspasos: Record<string, string>): string[]`

- [ ] **Step 1: Pruebas que fallan**

```js
test('contraseña temporal', () => {
  const c = generarContrasenaTemporal()
  assert.equal(c.length, 12)
  assert.match(c, /[A-Z]/); assert.match(c, /[a-z]/); assert.match(c, /\d/)
  assert.doesNotMatch(c, /[0O1lI]/)
  assert.notEqual(c, generarContrasenaTemporal())
})
test('alta: limpia y valida', () => {
  assert.deepEqual(validarAlta({ nombre: ' Ana Ruiz ', email: ' ANA@X.CO ', rol: 'lider' }).campos,
    { nombre_completo: 'Ana Ruiz', email: 'ana@x.co', rol: 'lider' })
  assert.ok(validarAlta({ nombre: 'Al', email: 'a@x.co', rol: 'lider' }).error)
  assert.ok(validarAlta({ nombre: 'Ana', email: 'mal', rol: 'lider' }).error)
  assert.ok(validarAlta({ nombre: 'Ana', email: 'a@x.co', rol: 'usuario' }).error)
})
const sup = { id: 's', rol: 'admin', es_superadmin: true }
const adm = { id: 'a', rol: 'admin', es_superadmin: false }
const adm2 = { id: 'a2', rol: 'admin', es_superadmin: false }
const lid = { id: 'l', rol: 'lider', es_superadmin: false }
test('quién administra a quién', () => {
  assert.equal(puedeAdministrar(sup, adm), true)
  assert.equal(puedeAdministrar(adm, lid), true)
  assert.equal(puedeAdministrar(adm, adm2), false)
  assert.equal(puedeAdministrar(adm, sup), false)
  assert.equal(puedeAdministrar(lid, lid), false)
  assert.deepEqual(rolesQuePuedeDar(sup), ['admin', 'lider', 'usuario'])
  assert.deepEqual(rolesQuePuedeDar(adm), ['lider', 'usuario'])
  assert.deepEqual(rolesQuePuedeDar(lid), [])
})
test('cambios prohibidos', () => {
  assert.ok(errorDeCambio(sup, sup, { rol: 'lider' }))
  assert.ok(errorDeCambio(sup, sup, { estado: 'inactivo' }))
  assert.ok(errorDeCambio(adm, lid, { rol: 'admin' }))
  assert.ok(errorDeCambio(adm, sup, { estado: 'inactivo' }))
  assert.equal(errorDeCambio(adm, lid, { estado: 'inactivo' }), null)
})
test('grupos que quedarían sin líder', () => {
  assert.deepEqual(gruposSinRelevo(['g1', 'g2'], { rol: 'usuario', estado: 'activo' }, { g1: 'x' }), ['g2'])
  assert.deepEqual(gruposSinRelevo(['g1'], { rol: 'lider', estado: 'inactivo' }, {}), ['g1'])
  assert.deepEqual(gruposSinRelevo(['g1'], { rol: 'admin', estado: 'activo' }, {}), [])
})
```

- [ ] **Step 2:** `pnpm test` → FALLA (no existe `lib/usuarios.ts`)
- [ ] **Step 3:** Implementar `lib/usuarios.ts`. Límite de nombre: 3–100. `validarAlta` acepta `admin` o `lider`; quién puede dar cada uno lo decide `rolesQuePuedeDar`.
- [ ] **Step 4:** `pnpm test` → 5 PASS
- [ ] **Step 5:** Commit `feat(usuarios): reglas de alta y cambio de usuarios`

### Task 2: Listar y crear usuarios

**Files:** Modify `app/api/users/route.ts`; Create `tests/api/mock-supabase.mjs`, `tests/api/usuarios.test.mjs`

**Interfaces — Produces:**
- `GET /api/users` (admin) sin parámetros: igual que hoy (líderes posibles, lo usa `useLideres`).
- `GET /api/users?todos=1` (admin): `{ data: { id, nombre_completo, email, rol, es_superadmin, estado, grupos: { id, nombre }[] }[] }`
- `exigirUsuario` entrega además `usuario.es_superadmin: boolean`; `GET /api/users/me` lo incluye en `data`.
- `POST /api/users` (admin) `{ nombre, email, rol }` → `{ data: { id }, contrasena_temporal: string }`

El disparador `handle_new_user` ya inserta la fila con rol `usuario`: al crear se hace **upsert** por `id`, no insert. Auth: `createUser({ email, password, email_confirm: true, app_metadata: { debe_cambiar_contrasena: true } })`. Actividad: `actividad_usuarios` `{ usuario_id: actor, accion: 'CREATE', tabla_afectada: 'users', registro_id }`.

- [ ] **Step 1:** Mock: servidor HTTP que responde `/auth/v1/user`, `/auth/v1/admin/users[/:id]`, `/rest/v1/{users,grupos,jovenes,actividad_usuarios}` en memoria, con tokens `tok-admin`, `tok-lider`, `tok-baja`, `tok-temporal`; expone `/__estado`. Las pruebas lo arrancan junto con `next start` (compilado contra el mock).
- [ ] **Step 2: Pruebas que fallan** (nombre → aserción):
  - `lider no lista ni crea` → 403, 403
  - `administrador del comité crea un administrador` → 403; crea un líder → 200
  - `admin lista con grupos` → 200, el líder trae `grupos.length === 1`
  - `alta` → 200, `contrasena_temporal.length === 12`, fila con `rol: 'lider'`, Auth con `debe_cambiar_contrasena: true`, 1 registro de actividad
  - `correo repetido` → 400, mensaje `Ya hay una cuenta con ese correo`, la fila existente no cambia
  - `falla al guardar la fila` → 500 y el usuario de Auth ya no existe
- [ ] **Step 3:** `pnpm build && pnpm test:api` → FALLA
- [ ] **Step 4:** Implementar las rutas.
- [ ] **Step 5:** `pnpm build && pnpm test:api` → PASS
- [ ] **Step 6:** Commit `feat(usuarios): listar y crear usuarios`

### Task 3: Editar usuario y nueva contraseña temporal

**Files:** Create `app/api/users/[id]/route.ts`; Test `tests/api/usuarios.test.mjs`

**Interfaces — Produces:**
- `PATCH /api/users/:id` (admin) `{ nombre?, rol?: RolAsignable, estado?: 'activo'|'inactivo', grupos?: string[], traspasos?: Record<grupoId, nuevoLiderId> }` → `{ success: true }`
- `POST /api/users/:id` (admin) → `{ contrasena_temporal }` (y vuelve a marcar el cambio obligatorio)

`grupos` = grupos que esta persona pasa a liderar. Orden: validar todo (incluidos nombres repetidos), luego traspasos, asignaciones y por último el usuario. Cada relevo debe ser admin o líder activo distinto de `:id`. Actividad `UPDATE` con los campos cambiados en `detalles`.

- [ ] **Step 1: Pruebas que fallan**
  - `admin no se desactiva a sí mismo` → 400
  - `administrador del comité edita a otro admin o al superadmin` (PATCH y POST) → 403, 403 y nada cambia
  - `administrador del comité sube un líder a admin` → 403
  - `superadmin desactiva a un admin` → 200
  - `quitar rol a un líder sin relevo` → 400 y el grupo conserva su líder
  - `con relevo` → 200, `grupos.lider_id` = relevo, `rol: 'usuario'`
  - `relevo con grupo del mismo nombre` → 400 con `GRUPO_REPETIDO`, nada cambia
  - `asignar grupo` → 200, `lider_id` = `:id`; asignar a un rol `usuario` sin subirlo → 400
  - `nueva contraseña` → 200, 12 caracteres, marca en `true`
- [ ] **Step 2:** `pnpm build && pnpm test:api` → FALLA
- [ ] **Step 3:** Implementar, usando `puedeAdministrar`, `errorDeCambio` y `gruposSinRelevo`.
- [ ] **Step 4:** `pnpm build && pnpm test:api` → PASS
- [ ] **Step 5:** Commit `feat(usuarios): editar, desactivar y traspasar grupos`

### Task 4: Cambio obligatorio de la contraseña temporal

**Files:** Modify `lib/api-servidor.ts`, `app/api/users/me/route.ts`, `app/dashboard/layout.tsx`, `hooks/useCurrentUser.ts`; Create `app/api/users/me/contrasena/route.ts`, `app/cambiar-contrasena/page.tsx`

**Interfaces — Produces:**
- `exigirUsuario` responde 403 `Cambia tu contraseña temporal antes de continuar` si la marca está activa.
- `GET /api/users/me` añade `data.debe_cambiar_contrasena: boolean`.
- `POST /api/users/me/contrasena` `{ password }` → `{ success: true }`; rechaza menos de 8 y la misma temporal (comprobar con `signInWithPassword` en un cliente anon).

La pantalla usa `AuthShell` y los campos de `NuevaContrasenaForm`; al guardar, vuelve a iniciar sesión con la nueva y va a `/dashboard`. El layout redirige allí cuando la marca está activa.

- [ ] **Step 1: Pruebas que fallan**
  - `con marca no se leen jóvenes` → `GET /api/jovenes` 403
  - `me informa la marca` → `true`
  - `contraseña corta` → 400; `la misma temporal` → 400
  - `cambio` → 200, marca `false`, y `GET /api/jovenes` 200
- [ ] **Step 2:** `pnpm build && pnpm test:api` → FALLA
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `pnpm build && pnpm test:api` → PASS
- [ ] **Step 5:** Commit `feat(auth): pedir cambio de la contraseña temporal`

### Task 5: Pantalla Usuarios

**Files:** Create `app/dashboard/usuarios/page.tsx`, `components/dashboard/UsuarioDialog.tsx`, `components/dashboard/ContrasenaTemporalDialog.tsx`, `hooks/useUsuarios.ts`, `tests/e2e/usuarios.cjs`; Modify `components/dashboard/nav-items.ts` (`soloAdmin?: boolean`), `Sidebar.tsx`, `BottomNav.tsx`, `app/dashboard/layout.tsx` (título `usuarios: 'Usuarios'`)

**Interfaces — Consumes:** rutas de las tareas 2 y 3. **Produces:** `useUsuarios(): { usuarios, isLoading, error, refetch, crear, actualizar, nuevaContrasena }`

"Usuarios" aparece en el menú solo para admin (incluido el superadmin); el administrador del comité ve todas las cuentas pero solo edita las que administra; quien entre por URL ve "Solo un administrador puede ver los usuarios". La ventana de contraseña muestra la clave una vez, con **Copiar** y **Enviar por WhatsApp** (`https://wa.me/?text=…` con correo, clave y dirección de `/login`). Al desactivar o quitar rol a quien lidera grupos, el formulario pide un nuevo líder por grupo antes de habilitar Guardar.

- [ ] **Step 1:** Recorrido Playwright contra el mock: admin ve "Usuarios" en el menú → crea líder → ve una clave de 12 → la cierra → Editar → "Nueva contraseña" muestra otra distinta. Líder: no ve "Usuarios". Administrador del comité: sin botón Editar en superadmin ni admins. Cero errores de página.
- [ ] **Step 2:** `node tests/e2e/usuarios.cjs` → FALLA
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** El recorrido pasa; capturas a 390 px y 1280 px revisadas.
- [ ] **Step 5:** Commit `feat(usuarios): pantalla para administrar usuarios`

### Task 6: El líder agrega jóvenes sin grupo

**Files:** Create `app/api/jovenes/sin-grupo/route.ts`, `app/api/grupos/[id]/jovenes/route.ts`; Modify `components/dashboard/AgregarJovenesDialog.tsx`, `hooks/useJovenes.ts`; Test `tests/api/usuarios.test.mjs`

**Interfaces — Produces:**
- `GET /api/jovenes/sin-grupo` (admin, líder) → `{ data: { id, nombre_completo }[] }` (nada más)
- `POST /api/grupos/:id/jovenes` `{ joven_ids: string[] }` (máx. 200) → `{ agregados: string[], rechazados: string[] }`

El admin puede agregar a cualquiera; el líder del grupo, solo jóvenes sin grupo o de grupos que él lidera. La condición va en el propio `update`, para que dos líderes no se lo quiten entre sí.

- [ ] **Step 1: Pruebas que fallan**
  - `sin-grupo solo trae id y nombre` → claves exactamente `['id','nombre_completo']`
  - `usuario sin permisos` → 403; `líder de otro grupo` → 403
  - `líder agrega uno sin grupo` → en `agregados`
  - `líder intenta uno de otro líder` → en `rechazados`, sigue en su grupo
  - `ya tomado por otro líder` → en `rechazados`
- [ ] **Step 2:** `pnpm build && pnpm test:api` → FALLA
- [ ] **Step 3:** Implementar; el diálogo une `jovenes` con la lista sin grupo (sin duplicados) y usa la ruta nueva.
- [ ] **Step 4:** `pnpm build && pnpm test:api` → PASS
- [ ] **Step 5:** Commit `feat(grupos): el líder puede agregar jóvenes sin grupo`

### Task 7: La base protege los niveles y rechaza cuentas desactivadas

**Files:** Create `supabase/migrations/<fecha>_cuentas_activas.sql`, `tests/sql/ensayo_cuentas_activas.sql`

Además: columna `users.es_superadmin boolean not null default false` con índice único parcial (`where es_superadmin`); borrar la política `"Admins can update any user"`; y que `prevent_self_privilege_change` impida a **cualquier** sesión que no sea `service_role` cambiar `rol`, `estado`, `id`, `email` o `es_superadmin`. La columna debe existir antes de desplegar las rutas (la consultan): esta migración es aditiva y se aplica **antes** de fusionar. Marcar la cuenta del dueño es una sentencia aparte, ejecutada al aplicar y no guardada en el repositorio.

**Interfaces — Produces:** `public.cuenta_activa() returns boolean` (`security definer`, `search_path` fijo, sin `execute` para `anon`): falso solo si la fila de `auth.uid()` en `users` no está `activo`.

En cada tabla de `public`, una política `as restrictive for all to authenticated` con `cuenta_activa()`. En `users`, el `select` permite además la fila propia (`/api/users/me` la necesita para avisar "cuenta desactivada"). Borrar `"Lider can create grupo"` y `"Lider can update own grupo"`.

- [ ] **Step 1:** Ensayo que simula con `request.jwt.claims` y termina en `raise exception` (no deja cambios): desactivado ve 0 jóvenes y 1 fila de `users` (la suya) y no puede reactivarse; líder activo ve los de su grupo y no puede crear grupos; admin activo ve todo pero no puede cambiar el rol de nadie ni marcarse superadmin.
- [ ] **Step 2:** Ejecutarlo en solo-reversión con la migración antepuesta → el mensaje `RESULTADO_ENSAYO` muestra los valores esperados.
- [ ] **Step 3:** Commit `fix(db): las cuentas desactivadas no leen ni escriben`
- [ ] **Step 4:** **Pedir permiso**, aplicar y marcar al superadmin; verificar que hay exactamente uno, políticas y avisos de seguridad.

### Task 8: Retirar las Edge Functions y abrir el PR

**Files:** Delete `supabase/functions/{auth,jovenes,grupos,create-user}`; Modify `CLAUDE.md` (arquitectura y despliegue)

- [ ] **Step 1:** Revisar en los registros de Supabase las invocaciones de `auth`, `jovenes`, `grupos` en los últimos 7 días. Si alguien las llama, detenerse y preguntar.
- [ ] **Step 2:** Borrar las carpetas y actualizar `CLAUDE.md`.
- [ ] **Step 3:** `pnpm test && pnpm build && pnpm test:api && node tests/e2e/usuarios.cjs && npx tsc --noEmit` → todo pasa
- [ ] **Step 4:** Commit `chore: retirar las Edge Functions sin uso`, push y abrir PR.
- [ ] **Step 5:** **Pedir permiso** para borrar las funciones de Supabase (después de fusionar). Mientras `auth` siga desplegada, un administrador del comité puede saltarse los niveles con ella.
