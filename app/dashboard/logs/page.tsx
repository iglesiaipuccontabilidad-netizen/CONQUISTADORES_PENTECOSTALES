'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Activity, ChevronRight } from 'lucide-react';
import Inicial from '@/components/dashboard/Inicial';
import { CargandoFormulario, ErrorCarga, Vacio } from '@/components/dashboard/estado-ui';
import { Button } from '@/components/ui/button';
import { useJovenes } from '@/hooks/useJovenes';
import { fechaISO, formatearFecha } from '@/utils/fechas';

const POR_TANDA = 20;

export default function ActividadPage() {
  const { jovenes = [], isLoading, error, refetch } = useJovenes();
  const [visibles, setVisibles] = useState(POR_TANDA);

  if (error) return <ErrorCarga error={error} onRetry={() => refetch()} />;
  if (isLoading) return <CargandoFormulario />;
  if (!jovenes.length) return <Vacio icon={Activity} titulo="Todavía no hay registros" texto="Aquí verás a los jóvenes a medida que se registren." />;

  const recientes = jovenes.filter((j) => j.created_at).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const dias = new Map<string, typeof recientes>();
  for (const j of recientes.slice(0, visibles)) {
    const dia = fechaISO(new Date(j.created_at));
    dias.set(dia, [...(dias.get(dia) ?? []), j]);
  }

  const hoy = new Date();
  const titulo = (dia: string) => {
    if (dia === fechaISO(hoy)) return 'Hoy';
    if (dia === fechaISO(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1))) return 'Ayer';
    return formatearFecha(dia, !dia.startsWith(String(hoy.getFullYear())));
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-6">
      <h1 className="text-lg font-bold">Últimos jóvenes registrados</h1>
      {[...dias].map(([dia, lista]) => (
        <section key={dia} aria-label={titulo(dia)}>
          <h2 className="font-semibold text-slate-700 mb-2">{titulo(dia)}</h2>
          <ul className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {lista.map((j) => (
              <li key={j.id}>
                <Link href={`/dashboard/jovenes/${j.id}`} className="flex items-center gap-3 px-4 py-3 min-h-16">
                  <Inicial nombre={j.nombre_completo} />
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold leading-snug wrap-anywhere">{j.nombre_completo}</span>
                    <span className="block text-sm text-slate-600">{new Date(j.created_at).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })}</span>
                  </span>
                  <ChevronRight size={20} className="text-slate-400" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {visibles < recientes.length && (
        <Button variant="outline" onClick={() => setVisibles((v) => v + POR_TANDA)} className="w-full h-12 rounded-xl text-base font-semibold">Ver más</Button>
      )}
    </div>
  );
}
