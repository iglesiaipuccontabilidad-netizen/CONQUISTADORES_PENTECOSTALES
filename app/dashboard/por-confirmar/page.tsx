'use client';

import { useState } from 'react';
import { Check, ClipboardCheck, Lock, X } from 'lucide-react';
import { toast } from 'sonner';
import CompartirRegistro from '@/components/dashboard/CompartirRegistro';
import ConfirmarDialog from '@/components/dashboard/ConfirmarDialog';
import Inicial from '@/components/dashboard/Inicial';
import { CargandoFormulario, ErrorCarga, Vacio } from '@/components/dashboard/estado-ui';
import { ESTADOS } from '@/components/dashboard/estados';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useSolicitudes, type DatosEnviados, type Solicitud } from '@/hooks/useSolicitudes';
import { calcularEdad, formatearFecha } from '@/utils/fechas';
import { mensajeDeError } from '@/utils/errores';
import { formatearCelular } from '@/utils/whatsapp';

const boton = 'h-12 px-5 rounded-xl text-base font-semibold';

/** Los datos como se leen en pantalla. */
function campos(d: DatosEnviados): [string, string][] {
  return [
    ['Nombre', d.nombre_completo],
    ['Nacimiento', `${formatearFecha(d.fecha_nacimiento, true)} (${calcularEdad(d.fecha_nacimiento)} años)`],
    ['Celular', formatearCelular(d.celular)],
    ['Estado', ESTADOS.filter((e) => d[e.key]).map((e) => e.label).join(', ') || 'Sin marcar'],
  ];
}

export default function PorConfirmarPage() {
  const { data: usuario, isPending: cargandoUsuario } = useCurrentUser();
  const { solicitudes, isLoading, error, refetch, resolver } = useSolicitudes();
  const [rechazar, setRechazar] = useState<Solicitud | null>(null);
  const [ocupado, setOcupado] = useState('');

  if (cargandoUsuario) return <CargandoFormulario />;
  if (usuario?.rol !== 'admin') return <Vacio icon={Lock} titulo="Solo un administrador puede confirmar datos" />;
  if (error) return <ErrorCarga error={error} onRetry={() => refetch()} />;
  if (isLoading || !solicitudes) return <CargandoFormulario />;

  const resolverUna = async (s: Solicitud, accion: 'aprobar' | 'rechazar') => {
    setOcupado(s.id);
    try {
      await resolver.mutateAsync({ id: s.id, accion });
      toast.success(accion === 'aprobar' ? `${s.nombre_completo} quedó confirmado` : 'Envío rechazado');
    } catch (e) {
      toast.error(mensajeDeError(e, 'No se pudo guardar. Intenta de nuevo.'));
    } finally {
      setOcupado('');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-6">
      <h1 className="sr-only">Por confirmar</h1>

      {solicitudes.length === 0 ? (
        <Vacio icon={ClipboardCheck} titulo="No hay nada por confirmar" texto="Cuando alguien llene el enlace, aparecerá aquí." />
      ) : (
        <ul className="space-y-3">
          {solicitudes.map((s) => {
            const antes = s.actual ? campos(s.actual) : null;
            return (
              <li key={s.id} className="bg-white border border-slate-200 rounded-2xl p-4 md:p-5">
                <div className="flex items-center gap-3">
                  <Inicial nombre={s.nombre_completo} />
                  <span className="min-w-0">
                    <h2 className="text-lg font-bold leading-snug wrap-anywhere">{s.nombre_completo}</h2>
                    <span className="block text-sm font-medium text-blue-800">{s.tipo === 'registro' ? 'Registro nuevo' : 'Actualiza sus datos'}</span>
                  </span>
                </div>
                <dl className="mt-3 space-y-2">
                  {campos(s.datos).map(([label, valor], i) => {
                    const cambia = antes && antes[i][1] !== valor;
                    return (
                      <div key={label}>
                        <dt className="text-sm text-slate-600">{label}</dt>
                        <dd className={cambia ? 'font-semibold bg-amber-50 rounded-lg px-2 py-1 -mx-2' : 'font-medium'}>{cambia ? `${antes[i][1]} → ${valor}` : valor}</dd>
                      </div>
                    );
                  })}
                </dl>
                {s.mismo_celular && (
                  <p className="mt-3 text-amber-950 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">Ese celular ya está a nombre de {s.mismo_celular}. Puede ser un familiar.</p>
                )}
                {s.tipo === 'actualizacion' && !s.actual && (
                  <p className="mt-3 text-rose-800">Ese joven ya no está en la lista.</p>
                )}
                <div className="mt-4 flex gap-3">
                  <Button onClick={() => resolverUna(s, 'aprobar')} disabled={!!ocupado} aria-label={`Aprobar a ${s.nombre_completo}`} className={`${boton} flex-1 bg-blue-600 hover:bg-blue-700`}><Check aria-hidden /> {ocupado === s.id ? 'Guardando…' : 'Aprobar'}</Button>
                  <Button variant="outline" onClick={() => setRechazar(s)} disabled={!!ocupado} aria-label={`Rechazar a ${s.nombre_completo}`} className={`${boton} text-rose-700 hover:text-rose-800`}><X aria-hidden /> Rechazar</Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section className="bg-white border border-slate-200 rounded-2xl p-4 md:p-5 space-y-3">
        <h2 className="text-lg font-bold">Enviar el enlace</h2>
        <p className="text-slate-600">Sirve para registrarse y para actualizar datos. Todo llega aquí para que lo confirmes.</p>
        <CompartirRegistro />
      </section>

      {rechazar && (
        <ConfirmarDialog
          titulo={`¿Rechazar lo que envió ${rechazar.nombre_completo}?`}
          texto="No se guardará ningún cambio."
          accion="Sí, rechazar"
          enCurso="Rechazando…"
          onClose={() => setRechazar(null)}
          onConfirmar={async () => {
            await resolverUna(rechazar, 'rechazar');
            setRechazar(null);
          }}
        />
      )}
    </div>
  );
}
