'use client';

import { useState } from 'react';
import { ClipboardCheck, Lock } from 'lucide-react';
import { toast } from 'sonner';
import CompartirRegistro from '@/components/dashboard/CompartirRegistro';
import ConfirmarDialog from '@/components/dashboard/ConfirmarDialog';
import SolicitudTarjeta, { type Decision } from '@/components/dashboard/SolicitudTarjeta';
import { CargandoFormulario, ErrorCarga, Vacio } from '@/components/dashboard/estado-ui';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useJovenes } from '@/hooks/useJovenes';
import { useSolicitudes, type Solicitud } from '@/hooks/useSolicitudes';
import { mensajeDeError } from '@/utils/errores';

export default function PorConfirmarPage() {
  const { data: usuario, isPending: cargandoUsuario } = useCurrentUser();
  const { solicitudes, isLoading, error, refetch, resolver } = useSolicitudes();
  const [rechazar, setRechazar] = useState<Solicitud | null>(null);
  const [ocupado, setOcupado] = useState('');
  const { jovenes } = useJovenes();

  if (cargandoUsuario) return <CargandoFormulario />;
  if (usuario?.rol !== 'admin') return <Vacio icon={Lock} titulo="Solo un administrador puede confirmar datos" />;
  if (error) return <ErrorCarga error={error} onRetry={() => refetch()} />;
  if (isLoading || !solicitudes) return <CargandoFormulario />;

  const resolverUna = async (s: Solicitud, accion: 'aprobar' | 'rechazar', decision: Decision = {}) => {
    setOcupado(s.id);
    try {
      await resolver.mutateAsync({ id: s.id, accion, ...decision });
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
          {solicitudes.map((s) => (
            <SolicitudTarjeta
              key={s.id}
              solicitud={s}
              jovenes={jovenes ?? []}
              ocupado={ocupado === s.id}
              bloqueado={!!ocupado}
              onAprobar={(decision) => resolverUna(s, 'aprobar', decision)}
              onRechazar={() => setRechazar(s)}
            />
          ))}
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
