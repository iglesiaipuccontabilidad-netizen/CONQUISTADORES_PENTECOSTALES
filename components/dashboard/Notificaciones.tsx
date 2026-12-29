'use client';

import { useState } from 'react';
import { Bell } from 'lucide-react';
import { toast } from 'sonner';
import CompartirRegistro from '@/components/dashboard/CompartirRegistro';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useNotificaciones } from '@/hooks/useNotificaciones';
import { fechaISO } from '@/utils/fechas';

const boton = 'h-12 px-5 rounded-xl text-base font-semibold';
const azul = `${boton} bg-blue-600 hover:bg-blue-700`;
const SIN_ACTIVAR = 'No se pudieron activar. Permite las notificaciones cuando el celular pregunte.';

function useAvisos() {
  const { data: usuario } = useCurrentUser();
  const recibe = usuario?.rol === 'admin' || usuario?.rol === 'lider';
  return { recibe, ...useNotificaciones(recibe) };
}

/** Fecha en que se dijo "Más tarde": al día siguiente se vuelve a preguntar. */
const RECORDAR = 'avisos-recordar';
const leer = () => (typeof window === 'undefined' ? '' : (localStorage.getItem(RECORDAR) ?? ''));

/** En Inicio: la app pide las notificaciones hasta que queden activadas. */
export function InvitacionNotificaciones() {
  const { recibe, estado, activar } = useAvisos();
  const [pospuesto, setPospuesto] = useState(() => leer() === fechaISO());
  if (!recibe || estado === 'activas' || estado === 'cargando') return null;

  const pedir = () => activar.mutate(undefined, { onError: () => toast.error(SIN_ACTIVAR) });
  const despues = () => { localStorage.setItem(RECORDAR, fechaISO()); setPospuesto(true); };
  const aviso = 'flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-2xl p-4 text-amber-950';

  if (estado === 'bloqueadas') {
    return (
      <p className={aviso}><Bell size={22} className="shrink-0" aria-hidden /><span><strong>Las notificaciones están bloqueadas.</strong> En el celular, entra a los ajustes de esta app (o del navegador), permite las notificaciones y vuelve a abrirla.</span></p>
    );
  }
  if (estado === 'no-disponible') {
    return (
      <p className={aviso}><Bell size={22} className="shrink-0" aria-hidden /><span><strong>Para recibir avisos, instala la app.</strong> En iPhone: ábrela en Safari, toca Compartir y elige “Agregar a inicio”.</span></p>
    );
  }
  return (
    <>
      <section className="flex flex-col sm:flex-row sm:items-center gap-3 bg-blue-50 border border-blue-200 rounded-2xl p-4">
        <p className="flex-1 flex items-start gap-3 font-semibold text-blue-950"><Bell size={22} className="shrink-0 text-blue-700" aria-hidden />Recibe los cumpleaños en este celular</p>
        <Button onClick={pedir} disabled={activar.isPending} className={azul}>Activar</Button>
      </section>
      <Dialog open={!pospuesto} onOpenChange={(abierto) => !abierto && despues()}>
        <DialogContent className="rounded-2xl" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="text-xl">Activa las notificaciones</DialogTitle>
            <DialogDescription className="text-base text-slate-600">Te avisaremos de los cumpleaños y de los datos por confirmar. Cuando el celular pregunte, toca “Permitir”.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <Button onClick={() => { despues(); pedir(); }} disabled={activar.isPending} className={azul}><Bell aria-hidden /> Activar</Button>
            <Button variant="outline" onClick={despues} className={boton}>Más tarde</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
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
