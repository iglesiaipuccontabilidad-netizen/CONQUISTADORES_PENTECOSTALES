'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, Pencil, Plus } from 'lucide-react';
import { toast } from 'sonner';
import ContrasenaTemporalDialog, { type Credencial } from '@/components/dashboard/ContrasenaTemporalDialog';
import Inicial from '@/components/dashboard/Inicial';
import UsuarioDialog from '@/components/dashboard/UsuarioDialog';
import { CargandoFormulario, ErrorCarga, Vacio } from '@/components/dashboard/estado-ui';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useUsuarios, type Usuario } from '@/hooks/useUsuarios';
import { etiquetaRol, puedeAdministrar } from '@/lib/usuarios';

export default function UsuariosPage() {
  return (
    <Suspense fallback={<CargandoFormulario />}>
      <Usuarios />
    </Suspense>
  );
}

function Usuarios() {
  const { data: actor, isPending: cargandoActor } = useCurrentUser();
  const esAdmin = actor?.rol === 'admin';
  const { usuarios, isLoading, error, refetch, crear, actualizar, nuevaContrasena } = useUsuarios(esAdmin);
  // ?joven=<id>: se llega desde un grupo para darle acceso a su líder
  const jovenInicial = useSearchParams().get('joven');
  const [abierto, setAbierto] = useState<Usuario | 'nuevo' | null>(jovenInicial ? 'nuevo' : null);
  const [credencial, setCredencial] = useState<Credencial | null>(null);

  const router = useRouter();
  // Al cerrar se quita ?joven=, para que la siguiente cuenta no quede ligada a ese joven
  const cerrar = () => {
    setAbierto(null);
    if (jovenInicial) router.replace('/dashboard/usuarios');
  };

  if (cargandoActor) return <CargandoFormulario />;
  if (!actor || !esAdmin) return <Vacio icon={Lock} titulo="Solo un administrador puede ver los usuarios" />;
  if (error) return <ErrorCarga error={error} onRetry={() => refetch()} />;
  if (isLoading || !usuarios) return <CargandoFormulario />;

  const editando = abierto && abierto !== 'nuevo' ? abierto : undefined;

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-6">
      <div className="flex items-center justify-between gap-3 min-h-12">
        <h1 className="sr-only">Usuarios</h1>
        <p className="text-slate-600">{usuarios.length} {usuarios.length === 1 ? 'cuenta' : 'cuentas'}</p>
        <Button onClick={() => setAbierto('nuevo')} className="h-12 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-base font-semibold"><Plus aria-hidden /> Crear usuario</Button>
      </div>

      <ul className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
        {usuarios.map((u) => (
          <li key={u.id} className="flex items-center gap-3 px-3 md:px-5 py-3">
            <Inicial nombre={u.nombre_completo} />
            <span className="flex-1 min-w-0">
              <span className="block font-semibold leading-snug wrap-anywhere">{u.nombre_completo}</span>
              <span className="block text-sm text-slate-600 wrap-anywhere">{u.email}</span>
              <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                <span className="font-medium text-blue-800">{etiquetaRol(u.rol, u.es_superadmin)}</span>
                {u.estado !== 'activo' && <span className="font-medium text-rose-700">Desactivada</span>}
                {u.grupos.length > 0 && <span className="text-slate-600">Lidera {u.grupos.map((g) => g.nombre).join(', ')}</span>}
              </span>
            </span>
            {puedeAdministrar(actor, u) && (
              <button type="button" onClick={() => setAbierto(u)} aria-label={`Editar a ${u.nombre_completo}`} className="h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-xl text-blue-700 hover:bg-blue-50">
                <Pencil size={20} aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>

      {abierto && (
        <UsuarioDialog
          usuario={editando}
          jovenInicial={abierto === 'nuevo' ? jovenInicial : null}
          usuarios={usuarios}
          actor={actor}
          onClose={cerrar}
          onCrear={async (datos) => {
            const { contrasena_temporal: contrasena, aviso } = await crear.mutateAsync(datos);
            cerrar();
            if (aviso) toast.error(aviso, { duration: 15_000 });
            setCredencial({ nombre: datos.nombre.trim(), email: datos.email.trim().toLowerCase(), contrasena });
          }}
          onGuardar={async (cambios) => {
            await actualizar.mutateAsync({ id: editando!.id, cambios });
            setAbierto(null);
            toast.success('Cambios guardados');
          }}
          onNuevaContrasena={async () => {
            const contrasena = await nuevaContrasena.mutateAsync(editando!.id);
            setAbierto(null);
            setCredencial({ nombre: editando!.nombre_completo, email: editando!.email, contrasena });
          }}
        />
      )}
      {credencial && <ContrasenaTemporalDialog credencial={credencial} onClose={() => setCredencial(null)} />}
    </div>
  );
}
