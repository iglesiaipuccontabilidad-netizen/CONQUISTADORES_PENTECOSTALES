'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Cake, Image as ImageIcon, Send } from 'lucide-react';
import { useCumpleanos, type CumpleanosDetalle } from '@/hooks/useCumpleanos';
import TarjetaCumpleanos from '@/components/dashboard/TarjetaCumpleanos';
import { ErrorCarga, Vacio } from '@/components/dashboard/estado-ui';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { MESES, partesFecha, textoCumpleanos } from '@/utils/fechas';
import { enlaceWhatsApp, formatearCelular, mensajeCumpleanos } from '@/utils/whatsapp';

export default function CumpleanosPage() {
  const { isLoading, error, refetch, cumpleanosHoy, jovenesPorMes, proximos30 } = useCumpleanos();
  const [vista, setVista] = useState<'proximos' | 'mes'>('proximos');
  const [tarjetaDe, setTarjetaDe] = useState<CumpleanosDetalle | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-4" role="status" aria-label="Cargando cumpleaños">
        <Skeleton className="h-40 w-full bg-slate-200/60 rounded-2xl" />
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-18 w-full bg-slate-200/60 rounded-2xl" />)}
      </div>
    );
  }
  if (error) return <ErrorCarga error={error} onRetry={() => refetch()} />;

  const mes = MESES[new Date().getMonth()];
  const lista = vista === 'proximos' ? proximos30 : jovenesPorMes;
  const vistas = [
    { id: 'proximos', label: 'Próximos 30 días', total: proximos30.length },
    { id: 'mes', label: `Todo ${mes}`, total: jovenesPorMes.length },
  ] as const;

  return (
    <div className="space-y-8 pb-6">
      <h1 className="sr-only">Cumpleaños</h1>

      <section aria-labelledby="hoy">
        <h2 id="hoy" className="text-lg font-bold mb-3">Hoy</h2>
        {cumpleanosHoy.length === 0 ? (
          <p className="bg-white border border-slate-200 rounded-2xl p-5 text-slate-600">
            Hoy nadie cumple años.
            {proximos30[0] && <> El próximo es <strong className="text-slate-900">{proximos30[0].nombre_completo}</strong>, {faltan(proximos30[0].dias).toLowerCase()}.</>}
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {cumpleanosHoy.map((joven) => (
              <li key={joven.id} className="bg-white border-2 border-[#F5A623] rounded-2xl p-4">
                <div className="flex items-center gap-4">
                  <span className="h-14 w-14 shrink-0 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center">
                    <Cake size={26} aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <Link href={`/dashboard/jovenes/${joven.id}`} className="block text-lg font-bold leading-snug hover:text-blue-700 wrap-anywhere">{joven.nombre_completo}</Link>
                    <p className="text-slate-600">Cumple {joven.cumple} años</p>
                  </div>
                </div>
                <Felicitar joven={joven} grande />
                <button type="button" onClick={() => setTarjetaDe(joven)} aria-label={`Tarjeta de ${joven.nombre_completo}`} className="mt-2 w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 font-semibold text-blue-800">
                  <ImageIcon size={18} aria-hidden /> Crear tarjeta
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Otros cumpleaños" className="space-y-3">
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-xl md:max-w-md">
          {vistas.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={vista === v.id}
              onClick={() => setVista(v.id)}
              className={cn('min-h-11 px-2 rounded-lg text-sm font-semibold transition-colors', vista === v.id ? 'bg-white text-blue-800 shadow-sm' : 'text-slate-700')}
            >
              {v.label} ({v.total})
            </button>
          ))}
        </div>

        {lista.length === 0 ? (
          <Vacio icon={Cake} titulo={vista === 'mes' ? `Nadie cumple años en ${mes}` : 'Sin cumpleaños en los próximos 30 días'} />
        ) : (
          <ul className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {lista.map((joven) => {
              const f = partesFecha(joven.fecha_nacimiento)!;
              const yaPaso = vista === 'mes' && f.dia < new Date().getDate();
              return (
                <li key={joven.id} className="flex items-center gap-3 md:gap-4 p-3 md:px-5">
                  <span className="w-14 shrink-0 text-center rounded-xl bg-blue-50 text-blue-900 py-1.5">
                    <span className="block text-xl font-bold leading-tight">{f.dia}</span>
                    <span className="block text-xs font-semibold">{MESES[f.mes - 1].slice(0, 3)}</span>
                  </span>
                  <Link href={`/dashboard/jovenes/${joven.id}`} className="flex-1 min-w-0 py-1 hover:text-blue-700">
                    <span className="block font-semibold leading-snug wrap-anywhere">{joven.nombre_completo}</span>
                    <span className="block text-sm text-slate-600">
                      {vista === 'mes' ? textoCumpleanos(f.dia, new Date().getDate()) : 'Cumple'} {joven.cumple} años
                      <span className="hidden md:inline">, {formatearCelular(joven.celular)}</span>
                    </span>
                  </Link>
                  {yaPaso || joven.dias === 0
                    ? <Felicitar joven={joven} />
                    : <span className="shrink-0 text-sm font-semibold text-blue-800">{faltan(joven.dias)}</span>}
                  <button type="button" onClick={() => setTarjetaDe(joven)} aria-label={`Tarjeta de ${joven.nombre_completo}`} className="h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-xl text-blue-700 hover:bg-blue-50">
                    <ImageIcon size={20} aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {tarjetaDe && <TarjetaCumpleanos joven={tarjetaDe} onClose={() => setTarjetaDe(null)} />}
    </div>
  );
}

function faltan(dias: number): string {
  return dias === 1 ? 'Mañana' : `En ${dias} días`;
}

function Felicitar({ joven, grande = false }: { joven: CumpleanosDetalle; grande?: boolean }) {
  const href = enlaceWhatsApp(joven.celular, mensajeCumpleanos(joven.nombre_completo));
  if (!href) {
    return <p className={cn('text-sm text-slate-600', grande && 'mt-4')}>Sin celular válido</p>;
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Felicitar a ${joven.nombre_completo} por WhatsApp`}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors shrink-0',
        grande ? 'mt-4 w-full h-12 bg-blue-600 text-white hover:bg-blue-700' : 'h-11 px-3 text-sm bg-blue-50 text-blue-800 hover:bg-blue-100'
      )}
    >
      <Send size={18} aria-hidden />
      {grande ? 'Felicitar por WhatsApp' : 'Felicitar'}
    </a>
  );
}
