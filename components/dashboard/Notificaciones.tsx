'use client';

import { useState } from 'react';
import { Bell } from 'lucide-react';
import { toast } from 'sonner';
import CompartirRegistro from '@/components/dashboard/CompartirRegistro';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useNotificaciones } from '@/hooks/useNotificaciones';

const boton = 'h-12 px-5 rounded-xl text-base font-semibold';
const azul = `${boton} bg-blue-600 hover:bg-blue-700`;
const DESCARTADO = 'avisos-descartado';
const SIN_ACTIVAR = 'No se pudieron activar. Permite las notificaciones cuando el celular pregunte.';

function useAvisos() {
  const { data: usuario } = useCurrentUser();
  const recibe = usuario?.rol === 'admin' || usuario?.rol === 'lider';
  return { recibe, ...useNotificaciones(recibe) };
}

/** Invitación en Inicio. Desaparece al activarlas o al decir "Ahora no". */
export function InvitacionNotificaciones() {
  const { recibe, estado, activar } = useAvisos();
  const [descartado, setDescartado] = useState(() => typeof window !== 'undefined' && localStorage.getItem(DESCARTADO) === '1');
  if (!recibe || estado !== 'apagadas' || descartado) return null;
  return (
    <section className="flex flex-col sm:flex-row sm:items-center gap-3 bg-blue-50 border border-blue-200 rounded-2xl p-4">
      <p className="flex-1 flex items-start gap-3 font-semibold text-blue-950"><Bell size={22} className="shrink-0 text-blue-700" aria-hidden />Recibe los cumpleaños en este celular</p>
      <div className="flex gap-2">
        <Button onClick={() => activar.mutate(undefined, { onError: () => toast.error(SIN_ACTIVAR) })} disabled={activar.isPending} className={azul}>Activar</Button>
        <Button variant="outline" onClick={() => { localStorage.setItem(DESCARTADO, '1'); setDescartado(true); }} className={`${boton} bg-white`}>Ahora no</Button>
      </div>
    </section>
  );
}

/** Tarjeta de Ajustes. */
export function TarjetaNotificaciones({ className }: { className: string }) {
  const { recibe, estado, activar, desactivar, probar } = useAvisos();
  if (!recibe) return null;
  const textos = {
    cargando: 'Revisando…',
    'no-disponible': 'Este navegador no permite notificaciones. En iPhone, instala primero la app desde Safari.',
    bloqueadas: 'Las bloqueaste. Actívalas en los ajustes del celular para esta app y vuelve a entrar.',
    apagadas: 'Cada mañana te avisaremos quién cumple años.',
    activas: 'Activadas en este dispositivo.',
  };
  return (
    <section className={className} aria-labelledby="avisos">
      <h2 id="avisos" className="text-lg font-bold">Notificaciones</h2>
      <p className="mt-1 text-slate-600">{textos[estado]}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {estado === 'apagadas' && (
          <Button onClick={() => activar.mutate(undefined, { onError: () => toast.error(SIN_ACTIVAR) })} disabled={activar.isPending} className={azul}><Bell aria-hidden /> Activar notificaciones</Button>
        )}
        {estado === 'activas' && (
          <>
            <Button
              onClick={() => probar.mutate(undefined, {
                onSuccess: (enviados) => (enviados ? toast.success('Prueba enviada') : toast.error('No se pudo enviar. Desactiva y vuelve a activar.')),
                onError: () => toast.error('No se pudo enviar la prueba. Intenta de nuevo.'),
              })}
              disabled={probar.isPending}
              className={azul}
            >
              Enviar prueba
            </Button>
            <Button variant="outline" onClick={() => desactivar.mutate(undefined, { onError: () => toast.error('No se pudieron desactivar. Intenta de nuevo.') })} disabled={desactivar.isPending} className={boton}>Desactivar</Button>
          </>
        )}
      </div>
      <div className="mt-5 border-t border-slate-200 pt-4">
        <p className="mb-3 text-slate-600">Envía el enlace para que los jóvenes se registren.</p>
        <CompartirRegistro />
      </div>
    </section>
  );
}
