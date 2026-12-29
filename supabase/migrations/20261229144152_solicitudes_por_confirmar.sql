-- Lo que llega por el enlace público queda aquí hasta que un administrador lo apruebe.
-- Solo del servidor: sin políticas y sin permisos para anon/authenticated.
create table if not exists public.solicitudes (
  id uuid primary key default gen_random_uuid(),
  joven_id uuid,                      -- joven que actualiza sus datos; vacío si es un registro nuevo
  nombre_completo text not null,
  celular text not null,
  datos jsonb not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'rechazada')),
  creada timestamptz not null default now(),
  resuelta timestamptz,
  resuelta_por uuid
);
create index if not exists solicitudes_pendientes on public.solicitudes (creada) where estado = 'pendiente';

alter table public.solicitudes enable row level security;
revoke all on public.solicitudes from anon, authenticated;
