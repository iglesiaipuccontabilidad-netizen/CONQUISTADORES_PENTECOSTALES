'use client';

import { useMemo, useState } from 'react';
import { Cake, Download, FileText, Share2, Sparkles, UserCheck, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import EstadosSelector from '@/components/dashboard/EstadosSelector';
import { ErrorCarga, CargandoFormulario } from '@/components/dashboard/estado-ui';
import { ESTADOS, type EstadoKey } from '@/components/dashboard/estados';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useGrupos } from '@/hooks/useGrupos';
import { useJovenes } from '@/hooks/useJovenes';
import { cn } from '@/lib/utils';
import { fechaISO, MESES } from '@/utils/fechas';
import { crearPdf, tablasReporte, type TipoReporte } from '@/utils/reportes';

const TIPOS: { id: TipoReporte; label: string; desc: string; icon: typeof FileText }[] = [
  { id: 'general', label: 'General', desc: 'Resumen y lista de jóvenes', icon: FileText },
  { id: 'cumpleanos', label: 'Cumpleaños', desc: 'Quiénes cumplen en un mes', icon: Cake },
  { id: 'estado', label: 'Estado espiritual', desc: 'Cuántos hay en cada estado', icon: Sparkles },
  { id: 'grupos', label: 'Grupos', desc: 'Líder y jóvenes por grupo', icon: UserCheck },
  { id: 'ingresos', label: 'Nuevos registros', desc: 'Los últimos 12 meses', icon: UserPlus },
];
const FILAS_PREVIA = 8;
const NINGUNO: Record<EstadoKey, boolean> = { bautizado: false, sellado: false, servidor: false, simpatizante: false };

export default function ReportesPage() {
  const { jovenes, isLoading, error, refetch } = useJovenes();
  const { grupos, isLoading: cargandoGrupos, error: errorGrupos, refetch: recargarGrupos } = useGrupos();
  const [tipo, setTipo] = useState<TipoReporte>('general');
  const [mes, setMes] = useState(new Date().getMonth() + 1);
  const [estados, setEstados] = useState(NINGUNO);
  const [generando, setGenerando] = useState(false);

  const tablas = useMemo(() => {
    const elegidos = ESTADOS.filter((e) => estados[e.key]);
    const lista = (jovenes ?? []).filter((j) => tipo !== 'general' || !elegidos.length || elegidos.some((e) => j[e.key]));
    return tablasReporte(tipo, { jovenes: lista, grupos: grupos ?? [], mes });
  }, [jovenes, grupos, tipo, mes, estados]);

  if (error || errorGrupos) return <ErrorCarga error={error ?? errorGrupos} onRetry={() => { refetch(); recargarGrupos(); }} />;
  if (isLoading || cargandoGrupos) return <CargandoFormulario />;

  const elegido = TIPOS.find((t) => t.id === tipo)!;
  const puedeCompartir = typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] });

  const generar = async (compartir: boolean) => {
    setGenerando(true);
    try {
      const doc = await crearPdf(elegido.label === 'General' ? 'Reporte general de jóvenes' : elegido.label, tablas);
      const nombre = `reporte-${tipo}-${fechaISO()}.pdf`;
      if (compartir) await navigator.share({ files: [new File([doc.output('blob')], nombre, { type: 'application/pdf' })], title: nombre });
      else doc.save(nombre);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast.error('No se pudo crear el PDF. Intenta de nuevo.');
    } finally {
      setGenerando(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-[320px_1fr] gap-5 items-start pb-6">
      <h1 className="sr-only">Reportes</h1>
      <div className="space-y-5">
        <fieldset>
          <legend className="text-lg font-bold mb-3">¿Qué reporte necesitas?</legend>
          <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-1">
            {TIPOS.map(({ id, label, desc, icon: Icon }) => (
              <label key={id} className={cn('flex items-center gap-4 min-h-16 px-4 py-2.5 rounded-xl border-2 cursor-pointer transition-colors has-focus-visible:ring-[3px] has-focus-visible:ring-blue-600/30', tipo === id ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white hover:border-slate-300')}>
                <input type="radio" name="tipo" className="sr-only" checked={tipo === id} onChange={() => setTipo(id)} />
                <Icon size={22} className={tipo === id ? 'text-blue-700' : 'text-slate-500'} aria-hidden />
                <span>
                  <span className="block font-semibold">{label}</span>
                  <span className="block text-sm text-slate-600">{desc}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {tipo === 'cumpleanos' && (
          <div>
            <label htmlFor="mes" className="block text-sm font-semibold mb-1.5">Mes</label>
            <Select value={String(mes)} onValueChange={(v) => setMes(Number(v))}>
              <SelectTrigger id="mes" className="w-full h-12! rounded-xl text-base bg-white capitalize"><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-72">{MESES.map((m, i) => <SelectItem key={m} value={String(i + 1)} className="min-h-11 text-base capitalize">{m}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        )}
        {tipo === 'general' && (
          <fieldset>
            <legend className="text-sm font-semibold">Incluir solo a</legend>
            <p className="text-sm text-slate-600 mt-1 mb-3">Si no marcas ninguno, salen todos.</p>
            <EstadosSelector valor={estados} onChange={(key, v) => setEstados((e) => ({ ...e, [key]: v }))} />
          </fieldset>
        )}
      </div>

      <section aria-labelledby="previa" className="min-w-0 bg-white border border-slate-200 rounded-2xl p-4 md:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 id="previa" className="text-lg font-bold">Vista previa</h2>
          <div className="flex gap-3">
            {puedeCompartir && <Button variant="outline" disabled={generando} onClick={() => generar(true)} className="flex-1 h-12 px-5 rounded-xl text-base font-semibold"><Share2 aria-hidden /> Compartir</Button>}
            <Button disabled={generando} onClick={() => generar(false)} className="flex-1 h-12 px-5 rounded-xl text-base font-semibold bg-blue-600 hover:bg-blue-700"><Download aria-hidden /> {generando ? 'Creando…' : 'Descargar PDF'}</Button>
          </div>
        </div>

        {tablas.map((tabla) => {
          // En la vista previa bastan las primeras columnas; el PDF las trae todas
          const columnas = tabla.columnas.slice(0, 4);
          const filas = tabla.columnas.length > 4 ? tabla.filas.slice(0, FILAS_PREVIA) : tabla.filas;
          return (
            <div key={tabla.titulo}>
              <h3 className="font-bold mb-2">{tabla.titulo}</h3>
              {tabla.filas.length === 0 ? <p className="text-slate-600">No hay datos para mostrar.</p> : (
                <table className="w-full text-left">
                  <thead><tr className="border-b border-slate-300">{columnas.map((c, i) => <th key={c} scope="col" className={cn('py-2 pr-3 text-sm font-semibold text-slate-700', i > 1 && tabla.columnas.length > 4 && i !== 2 && 'hidden sm:table-cell')}>{c}</th>)}</tr></thead>
                  <tbody>
                    {filas.map((fila, i) => (
                      <tr key={i} className="border-b border-slate-100">
                        {columnas.map((c, k) => <td key={c} className={cn('py-2.5 pr-3 align-top', k === 0 && 'wrap-anywhere', k > 0 && 'tabular-nums', k > 1 && tabla.columnas.length > 4 && k !== 2 && 'hidden sm:table-cell')}>{fila[k]}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {filas.length < tabla.filas.length && <p className="mt-3 text-sm text-slate-600">Y {tabla.filas.length - filas.length} más en el PDF, con todas las columnas.</p>}
            </div>
          );
        })}
      </section>
    </div>
  );
}
