'use client';

import { BarChart3 } from 'lucide-react';
import { ErrorCarga, Vacio } from '@/components/dashboard/estado-ui';
import { ESTADOS } from '@/components/dashboard/estados';
import { Skeleton } from '@/components/ui/skeleton';
import { useGrupos } from '@/hooks/useGrupos';
import { useJovenes } from '@/hooks/useJovenes';
import { calcularEdad } from '@/utils/fechas';
import { porcentaje, registrosPorMes } from '@/utils/reportes';

const RANGOS = [[12, 15], [16, 18], [19, 21], [22, 25], [26, 30], [31, 120]] as const;
const tarjeta = 'bg-white border border-slate-200 rounded-2xl p-5 md:p-6';

export default function EstadisticasPage() {
  const { jovenes = [], isLoading, error, refetch } = useJovenes();
  const { grupos = [] } = useGrupos();

  if (error) return <ErrorCarga error={error} onRetry={() => refetch()} />;
  if (isLoading) {
    return (
      <div className="grid md:grid-cols-2 gap-4" role="status" aria-label="Cargando estadísticas">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-64 bg-slate-200/60 rounded-2xl" />)}
      </div>
    );
  }
  if (!jovenes.length) return <Vacio icon={BarChart3} titulo="Aún no hay estadísticas" texto="Aparecerán cuando registres a los primeros jóvenes." />;

  const edades = jovenes.map((j) => calcularEdad(j.fecha_nacimiento)).filter((e) => e > 0);
  const promedio = edades.length ? Math.round(edades.reduce((a, b) => a + b, 0) / edades.length) : 0;
  const meses = registrosPorMes(jovenes);
  const maxMes = Math.max(1, ...meses.map((m) => m.total));
  const sinGrupo = jovenes.filter((j) => !j.grupo_id).length;

  const cifras = [
    ['Jóvenes', jovenes.length], ['Edad promedio', `${promedio} años`], ['Grupos', grupos.length], ['Nuevos este mes', meses[11].total],
  ];

  return (
    <div className="space-y-4 pb-6">
      <h1 className="sr-only">Estadísticas</h1>
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {cifras.map(([label, valor]) => (
          <div key={label} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col-reverse justify-end">
            <dt className="text-slate-600">{label}</dt>
            <dd className="text-2xl font-bold">{valor}</dd>
          </div>
        ))}
      </dl>

      <div className="grid lg:grid-cols-2 gap-4">
        <Barras titulo="Estado espiritual" nota="Un joven puede estar en varios." total={jovenes.length} conPorcentaje
          datos={ESTADOS.map((e) => ({ label: e.plural, valor: jovenes.filter((j) => j[e.key]).length }))} />
        <Barras titulo="Edades" total={Math.max(1, ...RANGOS.map(([a, b]) => edades.filter((e) => e >= a && e <= b).length))}
          datos={RANGOS.map(([a, b]) => ({ label: b > 100 ? `${a} o más` : `${a} a ${b}`, valor: edades.filter((e) => e >= a && e <= b).length }))} />

        <section className={tarjeta} aria-labelledby="registros">
          <h2 id="registros" className="text-lg font-bold">Nuevos registros por mes</h2>
          <p className="text-sm text-slate-600">Últimos 12 meses</p>
          <ol className="mt-5 flex items-end gap-0.5 sm:gap-2 h-48">
            {meses.map((m) => (
              <li key={`${m.mes}${m.anio}`} className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1">
                <span className="text-sm font-semibold tabular-nums">{m.total || ''}{!m.total && <span className="sr-only">0</span>}</span>
                <span aria-hidden className="w-full max-w-8 rounded-t bg-blue-600 min-h-0.5" style={{ height: `${(m.total / maxMes) * 70}%` }} />
                <span className="text-[11px] sm:text-xs text-slate-600"><span aria-hidden>{m.mes.slice(0, 3)}</span><span className="sr-only">{m.mes} de {m.anio}</span></span>
              </li>
            ))}
          </ol>
        </section>

        <Barras titulo="Jóvenes por grupo" total={jovenes.length} datos={[
          ...grupos.map((g) => ({ label: g.nombre, valor: jovenes.filter((j) => j.grupo_id === g.id).length })).sort((a, b) => b.valor - a.valor),
          ...(sinGrupo ? [{ label: 'Sin grupo', valor: sinGrupo }] : []),
        ]} />
      </div>
    </div>
  );
}

function Barras({ titulo, nota, datos, total, conPorcentaje = false }: {
  titulo: string; nota?: string; datos: { label: string; valor: number }[]; total: number; conPorcentaje?: boolean;
}) {
  return (
    <section className={tarjeta} aria-label={titulo}>
      <h2 className="text-lg font-bold">{titulo}</h2>
      {nota && <p className="text-sm text-slate-600">{nota}</p>}
      <ul className="mt-4 space-y-3.5">
        {datos.map((d) => (
          <li key={d.label}>
            <div className="flex justify-between gap-3 mb-1.5">
              <span>{d.label}</span>
              <span className="font-semibold tabular-nums shrink-0">{d.valor}{conPorcentaje && <span className="font-normal text-slate-600"> ({porcentaje(d.valor, total)})</span>}</span>
            </div>
            <div aria-hidden className="h-2.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-blue-600" style={{ width: `${total ? (d.valor / total) * 100 : 0}%` }} /></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
