'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { MessageCircle, Pencil, Trash2, UserCheck, UserMinus, UserPlus, Users } from 'lucide-react';
import { toast } from 'sonner';
import AgregarJovenesDialog from '@/components/dashboard/AgregarJovenesDialog';
import ConfirmarDialog from '@/components/dashboard/ConfirmarDialog';
import Inicial from '@/components/dashboard/Inicial';
import { CargandoFormulario, ErrorCarga, Vacio, Volver } from '@/components/dashboard/estado-ui';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useGrupo, useGrupos } from '@/hooks/useGrupos';
import { useJovenes } from '@/hooks/useJovenes';
import { mensajeDeError } from '@/utils/errores';
import { calcularEdad } from '@/utils/fechas';
import { enlaceWhatsApp } from '@/utils/whatsapp';
import type { Joven } from '@/types/index';

const accion = 'h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-xl transition-colors';

export default function GrupoPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: grupo, isPending, error, refetch } = useGrupo(id);
  const { grupos, deleteGrupo } = useGrupos();
  const { jovenes, isLoading: cargandoJovenes, error: errorJovenes, refetch: recargarJovenes, updateJoven } = useJovenes();
  const { data: usuario } = useCurrentUser();
  const [agregar, setAgregar] = useState(false);
  const [porSacar, setPorSacar] = useState<Joven | null>(null);
  const [eliminar, setEliminar] = useState(false);

  if (isPending || cargandoJovenes) return <CargandoFormulario />;
  if (!grupo || errorJovenes) return <ErrorCarga error={error ?? errorJovenes} onRetry={() => { refetch(); recargarJovenes(); }} />;

  const esAdmin = usuario?.rol === 'admin';
  const integrantes = (jovenes ?? []).filter((j) => j.grupo_id === id);
  const boton = 'h-12 px-5 rounded-xl text-base font-semibold';

  return (
    <div className="max-w-4xl mx-auto space-y-4 pb-6">
      <Volver href="/dashboard/grupos">Grupos</Volver>

      <section className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6">
        <h1 className="text-xl md:text-2xl font-bold leading-snug text-balance wrap-anywhere">{grupo.nombre}</h1>
        {grupo.descripcion && <p className="mt-1 text-slate-600 max-w-prose">{grupo.descripcion}</p>}
        <p className="mt-3 inline-flex items-center gap-2 text-slate-700"><UserCheck size={18} className="text-blue-600" aria-hidden /> {grupo.lider?.nombre_completo ? `Lidera ${grupo.lider.nombre_completo}` : 'Sin líder'}{grupo.lider?.sin_acceso && <span className="text-slate-500">(sin acceso a la app)</span>}</p>
        {esAdmin && grupo.lider?.sin_acceso && (
          <p><Link href={`/dashboard/usuarios?joven=${grupo.lider.id}`} className="inline-flex items-center min-h-11 font-semibold text-blue-800 underline">Dar acceso a la app</Link></p>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild variant="outline" className={boton}><Link href={`/dashboard/grupos/${id}/editar`}><Pencil aria-hidden /> Editar</Link></Button>
          {esAdmin && (
            <Button variant="outline" onClick={() => (integrantes.length ? toast.error('Primero pasa a los jóvenes a otro grupo. Solo se puede eliminar un grupo vacío.') : setEliminar(true))} className={`${boton} text-rose-700 hover:bg-rose-50 hover:text-rose-800`}>
              <Trash2 aria-hidden /> Eliminar
            </Button>
          )}
        </div>
      </section>

      <section aria-labelledby="integrantes" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="integrantes" className="text-lg font-bold">{integrantes.length} {integrantes.length === 1 ? 'joven' : 'jóvenes'}</h2>
          <Button onClick={() => setAgregar(true)} className={`${boton} bg-blue-600 hover:bg-blue-700`}><UserPlus aria-hidden /> Agregar</Button>
        </div>
        {integrantes.length === 0 ? (
          <Vacio icon={Users} titulo="Este grupo está vacío" texto="Toca Agregar y marca a los jóvenes que hacen parte." />
        ) : (
          <ul className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {integrantes.map((j) => {
              const whatsapp = enlaceWhatsApp(j.celular);
              return (
                <li key={j.id} className="flex items-center gap-1 px-3 md:px-5 py-2.5">
                  <Link href={`/dashboard/jovenes/${j.id}`} className="flex-1 min-w-0 flex items-center gap-3">
                    <Inicial nombre={j.nombre_completo} />
                    <span className="min-w-0">
                      <span className="block font-semibold leading-snug wrap-anywhere">{j.nombre_completo}</span>
                      <span className="block text-sm text-slate-600">{calcularEdad(j.fecha_nacimiento)} años</span>
                    </span>
                  </Link>
                  {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`Escribir a ${j.nombre_completo} por WhatsApp`} className={`${accion} text-emerald-700 hover:bg-emerald-50`}><MessageCircle size={20} aria-hidden /></a>}
                  {esAdmin && <button type="button" onClick={() => setPorSacar(j)} aria-label={`Sacar a ${j.nombre_completo} del grupo`} className={`${accion} text-rose-700 hover:bg-rose-50`}><UserMinus size={20} aria-hidden /></button>}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {agregar && <AgregarJovenesDialog grupo={grupo} grupos={grupos ?? []} onClose={() => setAgregar(false)} />}
      {porSacar && (
        <ConfirmarDialog
          titulo={`¿Sacar a ${porSacar.nombre_completo}?`}
          texto={`Ya no estará en ${grupo.nombre}, pero seguirá registrado.`}
          accion="Sí, sacar"
          enCurso="Sacando…"
          onClose={() => setPorSacar(null)}
          onConfirmar={async () => {
            try {
              await updateJoven.mutateAsync({ id: porSacar.id, data: { grupo_id: null } });
              toast.success(`${porSacar.nombre_completo} ya no está en el grupo`);
              setPorSacar(null);
            } catch (error) {
              toast.error(mensajeDeError(error, 'No se pudo sacar del grupo. Intenta de nuevo.'));
            }
          }}
        />
      )}
      {eliminar && (
        <ConfirmarDialog
          titulo={`¿Eliminar ${grupo.nombre}?`}
          texto="El grupo dejará de aparecer en la app."
          accion="Sí, eliminar"
          enCurso="Eliminando…"
          onClose={() => setEliminar(false)}
          onConfirmar={async () => {
            try {
              await deleteGrupo.mutateAsync(id);
              toast.success('Grupo eliminado');
              router.push('/dashboard/grupos');
            } catch (error) {
              toast.error(mensajeDeError(error, 'No se pudo eliminar el grupo. Intenta de nuevo.'));
            }
          }}
        />
      )}
    </div>
  );
}
