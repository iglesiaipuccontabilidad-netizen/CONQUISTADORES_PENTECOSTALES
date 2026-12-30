'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Cake, ChevronRight, ClipboardCheck, ImageIcon, MessageCircle, UserCheck, UserPlus } from 'lucide-react';
import { ErrorCarga } from '@/components/dashboard/estado-ui';
import { ESTADOS } from '@/components/dashboard/estados';
import Inicial from '@/components/dashboard/Inicial';
import { InvitacionNotificaciones } from '@/components/dashboard/Notificaciones';
import TarjetaCumpleanos from '@/components/dashboard/TarjetaCumpleanos';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCumpleanos } from '@/hooks/useCumpleanos';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useJovenes } from '@/hooks/useJovenes';
import { useSolicitudes } from '@/hooks/useSolicitudes';
import { enlaceWhatsApp, mensajeCumpleanos } from '@/utils/whatsapp';

const DIAS_NUEVO = 7;
const MAX_NUEVOS = 4;
const tarjeta = 'bg-white border border-slate-200 rounded-2xl';

const faltan = (dias: number) => (dias === 1 ? 'mañana' : `en ${dias} días`);

export default function InicioPage() {
  const { jovenes = [], isLoading, error, refetch } = useJovenes();
  const { cumpleanosHoy, proximos30 } = useCumpleanos();
  const { data: usuario } = useCurrentUser();
  const { solicitudes } = useSolicitudes();
  const [tarjetaDe, setTarjetaDe] = useState<{ id: string; nombre_completo: string } | null>(null);

  if (error) return <ErrorCarga error={error} onRetry={() => refetch()} />;
  if (isLoading) {
    return (
      <div className="space-y-4" role="status" aria-label="Cargando">
        <Skeleton className="h-28 bg-slate-200/60 rounded-2xl" />
        <Skeleton className="h-48 bg-slate-200/60 rounded-2xl" />
        <Skeleton className="h-32 bg-slate-200/60 rounded-2xl" />
      </div>
    );
  }

  const desde = new Date();
  desde.setDate(desde.getDate() - DIAS_NUEVO);
  const nuevos = jovenes
    .filter((j) => j.created_at && new Date(j.created_at) >= desde)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const sinGrupo = jovenes.filter((j) => !j.grupo_id).length;
  const nombre = usuario?.nombre_completo?.trim().split(' ')[0];

  return (
    <div className="space-y-6 pb-6">
      <section className="bg-slate-950 text-white rounded-2xl p-5 md:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <h1 className="text-2xl font-bold">Hola{nombre ? `, ${nombre}` : ''}</h1>
          <p className="mt-1 text-slate-300">
            {jovenes.length === 1 ? 'Tienes 1 joven a tu cuidado.' : `Tienes ${jovenes.length} jóvenes a tu cuidado.`}
          </p>
        </div>
        <Button asChild className="h-12 px-6 rounded-xl text-base font-semibold bg-blue-600 hover:bg-blue-500">
          <Link href="/dashboard/jovenes/nuevo"><UserPlus aria-hidden /> Registrar joven</Link>
        </Button>
      </section>

      {!!solicitudes?.length && (
        <Link href="/dashboard/por-confirmar" className="flex items-center gap-3 min-h-16 px-4 rounded-2xl bg-blue-50 border border-blue-300 text-blue-950 font-semibold">
          <ClipboardCheck size={22} aria-hidden />
          <span className="flex-1">{solicitudes.length} por confirmar</span>
          <ChevronRight size={20} aria-hidden />
        </Link>
      )}

      <InvitacionNotificaciones />

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <section aria-labelledby="cumples" className="space-y-3">
          <Titulo id="cumples" href="/dashboard/cumpleanos" enlace="Ver todos">Cumpleaños</Titulo>
          <ul className={`${tarjeta} divide-y divide-slate-100`}>
            {cumpleanosHoy.map((j) => {
              const whatsapp = enlaceWhatsApp(j.celular, mensajeCumpleanos(j.nombre_completo));
              return (
                <li key={j.id} className="p-4 bg-amber-50 first:rounded-t-2xl last:rounded-b-2xl">
                  <div className="flex items-center gap-3">
                    <span className="h-11 w-11 shrink-0 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center"><Cake size={22} aria-hidden /></span>
                    <Link href={`/dashboard/jovenes/${j.id}`} className="flex-1 min-w-0">
                      <span className="block font-semibold leading-snug wrap-anywhere">{j.nombre_completo}</span>
                      <span className="block text-sm text-slate-700">Hoy cumple {j.cumple} años</span>
                    </Link>
                  </div>
                  <div className="mt-3 flex gap-3">
                    {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`Felicitar a ${j.nombre_completo} por WhatsApp`} className="h-11 flex-1 inline-flex items-center justify-center rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold">Felicitar</a>}
                    <button type="button" onClick={() => setTarjetaDe(j)} aria-label={`Tarjeta de ${j.nombre_completo}`} className="h-11 flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white font-semibold text-blue-800">
                      <ImageIcon size={18} aria-hidden /> Tarjeta
                    </button>
                  </div>
                </li>
              );
            })}
            {proximos30.slice(0, 3).map((j) => (
              <li key={j.id}>
                <Link href={`/dashboard/jovenes/${j.id}`} className="flex items-center gap-3 px-4 py-3">
                  <Inicial nombre={j.nombre_completo} />
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold leading-snug wrap-anywhere">{j.nombre_completo}</span>
                    <span className="block text-sm text-slate-600">Cumple {j.cumple} {faltan(j.dias)}</span>
                  </span>
                  <ChevronRight size={20} className="text-slate-400" aria-hidden />
                </Link>
              </li>
            ))}
            {!cumpleanosHoy.length && !proximos30.length && <li className="p-5 text-slate-600">Nadie cumple años en los próximos 30 días.</li>}
          </ul>
        </section>

        <section aria-labelledby="nuevos" className="space-y-3">
          <Titulo id="nuevos" href="/dashboard/logs" enlace="Ver todos">Nuevos esta semana</Titulo>
          <ul className={`${tarjeta} divide-y divide-slate-100`}>
            {nuevos.slice(0, MAX_NUEVOS).map((j) => {
              const whatsapp = enlaceWhatsApp(j.celular);
              return (
                <li key={j.id} className="flex items-center gap-1 px-4 py-3">
                  <Link href={`/dashboard/jovenes/${j.id}`} className="flex-1 min-w-0 flex items-center gap-3">
                    <Inicial nombre={j.nombre_completo} />
                    <span className="min-w-0">
                      <span className="block font-semibold leading-snug wrap-anywhere">{j.nombre_completo}</span>
                      <span className="block text-sm text-slate-600">{j.grupo_id ? 'Ya tiene grupo' : 'Falta asignarle grupo'}</span>
                    </span>
                  </Link>
                  {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`Escribir a ${j.nombre_completo} por WhatsApp`} className="h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-xl text-emerald-700 hover:bg-emerald-50"><MessageCircle size={20} aria-hidden /></a>}
                </li>
              );
            })}
            {nuevos.length === 0 && <li className="p-5 text-slate-600">Nadie se ha registrado en los últimos 7 días.</li>}
            {nuevos.length > MAX_NUEVOS && <li className="px-4 py-3 text-slate-600">Y {nuevos.length - MAX_NUEVOS} más</li>}
          </ul>

          {sinGrupo > 0 && (
            <Link href="/dashboard/jovenes?grupo=sin-grupo" className="flex items-center gap-3 min-h-16 px-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 font-semibold">
              <UserCheck size={22} aria-hidden />
              <span className="flex-1">{sinGrupo === 1 ? '1 joven no tiene grupo' : `${sinGrupo} jóvenes no tienen grupo`}</span>
              <ChevronRight size={20} aria-hidden />
            </Link>
          )}
        </section>
      </div>

      <section aria-labelledby="estado" className="space-y-3">
        <Titulo id="estado" href="/dashboard/estadisticas" enlace="Ver estadísticas">Estado espiritual</Titulo>
        <dl className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {ESTADOS.map((e) => (
            <div key={e.key} className={`${tarjeta} p-4 flex flex-col-reverse justify-end`}>
              <dt className="text-slate-600">{e.plural}</dt>
              <dd className="text-2xl font-bold tabular-nums">{jovenes.filter((j) => j[e.key]).length}</dd>
            </div>
          ))}
        </dl>
      </section>
      {tarjetaDe && <TarjetaCumpleanos joven={tarjetaDe} onClose={() => setTarjetaDe(null)} />}
    </div>
  );
}

function Titulo({ id, href, enlace, children }: { id: string; href: string; enlace: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 id={id} className="text-lg font-bold">{children}</h2>
      <Link href={href} className="inline-flex items-center min-h-11 font-semibold text-blue-800">{enlace}</Link>
    </div>
  );
}
