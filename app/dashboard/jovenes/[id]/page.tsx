'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { MessageCircle, Pencil, Phone, Trash2 } from 'lucide-react';
import EliminarJovenDialog from '@/components/dashboard/EliminarJovenDialog';
import { EstadosBadges } from '@/components/dashboard/estados';
import { CargandoFormulario, ErrorCarga, Volver } from '@/components/dashboard/estado-ui';
import { Button } from '@/components/ui/button';
import { useGrupos } from '@/hooks/useGrupos';
import { useJoven } from '@/hooks/useJovenes';
import { calcularEdad, fechaISO, formatearFecha, proximoCumpleanos } from '@/utils/fechas';
import { celularInternacional, enlaceWhatsApp, formatearCelular } from '@/utils/whatsapp';

export default function FichaJovenPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: joven, isPending, error, refetch } = useJoven(id);
  const { grupos } = useGrupos();
  const [eliminar, setEliminar] = useState(false);

  if (isPending) return <CargandoFormulario />;
  if (!joven) return <ErrorCarga error={error} onRetry={() => refetch()} />;

  const whatsapp = enlaceWhatsApp(joven.celular);
  const numero = celularInternacional(joven.celular);
  const grupo = grupos?.find((g) => g.id === joven.grupo_id);
  const cumple = proximoCumpleanos(joven.fecha_nacimiento);
  const registrado = joven.created_at ? formatearFecha(fechaISO(new Date(joven.created_at)), true) : 'Sin fecha';
  const boton = 'h-12 px-5 rounded-xl text-base font-semibold';

  const datos: [string, React.ReactNode][] = [
    ['Celular', formatearCelular(joven.celular)],
    ['Fecha de nacimiento', formatearFecha(joven.fecha_nacimiento, true)],
    ['Próximo cumpleaños', !cumple ? 'Sin fecha' : cumple.dias === 0 ? `Hoy cumple ${cumple.cumple} años` : `Cumple ${cumple.cumple} en ${cumple.dias} ${cumple.dias === 1 ? 'día' : 'días'}`],
    ['Grupo', grupo ? <Link href={`/dashboard/grupos/${grupo.id}`} className="inline-flex items-center min-h-11 -my-2.5 text-blue-800 underline underline-offset-4">{grupo.nombre}</Link> : joven.grupo?.nombre ?? 'Sin grupo'],
    ['Dirección', joven.direccion || 'Sin dirección'],
    ['Registrado', registrado],
    ['Autorización de datos', joven.consentimiento_datos_personales ? 'Autorizó el tratamiento de sus datos' : 'No consta'],
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-6">
      <Volver href="/dashboard/jovenes">Jóvenes</Volver>

      <section className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6">
        <div className="flex items-center gap-4">
          <span aria-hidden className="h-16 w-16 shrink-0 rounded-2xl bg-blue-600 text-white text-2xl font-bold flex items-center justify-center">
            {joven.nombre_completo?.trim()[0]?.toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 className="text-xl md:text-2xl font-bold leading-snug text-balance wrap-anywhere">{joven.nombre_completo}</h1>
            <p className="text-slate-600">{calcularEdad(joven.fecha_nacimiento)} años</p>
          </div>
        </div>
        <EstadosBadges joven={joven} className="mt-4" />
        <div className="grid grid-cols-2 sm:flex gap-3 mt-5">
          {whatsapp && (
            <Button asChild className={`${boton} bg-emerald-700 hover:bg-emerald-800`}>
              <a href={whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden /> WhatsApp</a>
            </Button>
          )}
          {numero && (
            <Button asChild variant="outline" className={boton}><a href={`tel:+${numero}`}><Phone aria-hidden /> Llamar</a></Button>
          )}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-2xl px-5 md:px-6" aria-label="Datos del joven">
        <dl className="divide-y divide-slate-100">
          {datos.map(([titulo, valor]) => (
            <div key={titulo} className="py-3.5 sm:grid sm:grid-cols-[220px_1fr] sm:gap-4">
              <dt className="text-sm sm:text-base text-slate-600">{titulo}</dt>
              <dd className="text-base font-medium break-words">{valor}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid grid-cols-2 sm:flex sm:justify-end gap-3">
        <Button variant="outline" onClick={() => setEliminar(true)} className={`${boton} text-rose-700 hover:bg-rose-50 hover:text-rose-800`}><Trash2 aria-hidden /> Eliminar</Button>
        <Button asChild className={`${boton} bg-blue-600 hover:bg-blue-700`}><Link href={`/dashboard/jovenes/${id}/editar`}><Pencil aria-hidden /> Editar</Link></Button>
      </div>

      <EliminarJovenDialog joven={eliminar ? joven : null} onClose={() => setEliminar(false)} onDeleted={() => router.push('/dashboard/jovenes')} />
    </div>
  );
}
