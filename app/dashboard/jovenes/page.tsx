'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, MessageCircle, Pencil, Search, SlidersHorizontal, Trash2, UserPlus, Users, X } from 'lucide-react';
import { useJovenes } from '@/hooks/useJovenes';
import { useGrupos } from '@/hooks/useGrupos';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorCarga, Vacio } from '@/components/dashboard/estado-ui';
import Inicial from '@/components/dashboard/Inicial';
import { ESTADOS, EstadosBadges, type EstadoKey } from '@/components/dashboard/estados';
import EliminarJovenDialog from '@/components/dashboard/EliminarJovenDialog';
import { cn } from '@/lib/utils';
import { calcularEdad, MESES, partesFecha } from '@/utils/fechas';
import { coincideNombre, normalizar } from '@/utils/texto';
import { enlaceWhatsApp, formatearCelular } from '@/utils/whatsapp';
import type { Joven } from '@/types/index';

const POR_PAGINA = 12;
const SIN_FILTROS = { edad: 'todos', estado: 'todos', mes: 'todos', grupo: 'todos' };
type Filtros = typeof SIN_FILTROS;
type Orden = { campo: 'nombre' | 'edad'; asc: boolean };

const accion = 'h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-xl transition-colors';

/** Permite llegar desde otra pantalla con un filtro puesto: /dashboard/jovenes?grupo=sin-grupo */
function filtrosIniciales(): Filtros {
  if (typeof window === 'undefined') return SIN_FILTROS;
  const grupo = new URLSearchParams(window.location.search).get('grupo');
  return grupo ? { ...SIN_FILTROS, grupo } : SIN_FILTROS;
}

export default function JovenesPage() {
  const { jovenes, isLoading, error, refetch } = useJovenes();
  const { grupos } = useGrupos();
  const { data: currentUser } = useCurrentUser();
  const puedeEliminar = currentUser?.estado === 'activo';

  const [busqueda, setBusqueda] = useState('');
  const [filtros, setFiltros] = useState<Filtros>(filtrosIniciales);
  const [verFiltros, setVerFiltros] = useState(false);
  const [orden, setOrden] = useState<Orden>({ campo: 'nombre', asc: true });
  const [pagina, setPagina] = useState(1);
  const [porEliminar, setPorEliminar] = useState<Joven | null>(null);

  const nombreGrupo = useMemo(() => new Map((grupos ?? []).map((g) => [g.id, g.nombre])), [grupos]);

  const resultado = useMemo(() => {
    const texto = normalizar(busqueda.trim());
    const digitos = busqueda.replace(/\D/g, '');
    const [min, max] = filtros.edad.split('-').map(Number);

    return (jovenes ?? [])
      .filter((j) => {
        if (texto && !coincideNombre(j.nombre_completo, texto)
          && !(digitos.length >= 3 && j.celular?.replace(/\D/g, '').includes(digitos))) return false;
        if (filtros.edad !== 'todos') {
          const edad = calcularEdad(j.fecha_nacimiento);
          if (edad < min || edad > max) return false;
        }
        if (filtros.estado !== 'todos' && !j[filtros.estado as EstadoKey]) return false;
        if (filtros.mes !== 'todos' && partesFecha(j.fecha_nacimiento)?.mes !== Number(filtros.mes)) return false;
        if (filtros.grupo === 'sin-grupo') return !j.grupo_id;
        return filtros.grupo === 'todos' || j.grupo_id === filtros.grupo;
      })
      .sort((a, b) => {
        const dif = orden.campo === 'edad'
          ? calcularEdad(a.fecha_nacimiento) - calcularEdad(b.fecha_nacimiento)
          : (a.nombre_completo ?? '').localeCompare(b.nombre_completo ?? '', 'es');
        return orden.asc ? dif : -dif;
      });
  }, [jovenes, busqueda, filtros, orden]);

  const totalPaginas = Math.max(1, Math.ceil(resultado.length / POR_PAGINA));
  const paginaActual = Math.min(pagina, totalPaginas);
  const visibles = resultado.slice((paginaActual - 1) * POR_PAGINA, paginaActual * POR_PAGINA);
  const filtrosActivos = Object.values(filtros).filter((v) => v !== 'todos').length;

  const filtrar = (cambio: Partial<Filtros>) => {
    setFiltros((f) => ({ ...f, ...cambio }));
    setPagina(1);
  };
  const limpiar = () => {
    setBusqueda('');
    filtrar(SIN_FILTROS);
  };
  const ordenar = (campo: Orden['campo']) =>
    setOrden((o) => ({ campo, asc: o.campo === campo ? !o.asc : true }));

  if (error) return <ErrorCarga error={error} onRetry={() => refetch()} />;

  const total = jovenes?.length ?? 0;
  const camposFiltro = [
    { id: 'edad', label: 'Edad', opciones: [['todos', 'Todas'], ['12-15', '12 a 15 años'], ['16-18', '16 a 18 años'], ['19-25', '19 a 25 años'], ['26-30', '26 a 30 años'], ['31-120', '31 años o más']] },
    { id: 'estado', label: 'Estado espiritual', opciones: [['todos', 'Todos'], ...ESTADOS.map((e) => [e.key, e.plural])] },
    { id: 'mes', label: 'Mes de cumpleaños', opciones: [['todos', 'Todos'], ...MESES.map((m, i) => [String(i + 1), m[0].toUpperCase() + m.slice(1)])] },
    { id: 'grupo', label: 'Grupo', opciones: [['todos', 'Todos'], ['sin-grupo', 'Sin grupo'], ...(grupos ?? []).map((g) => [g.id, g.nombre])] },
  ] as const;

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="sr-only">Jóvenes</h1>
        <p className="text-slate-600">
          {isLoading ? 'Cargando…' : `${total} ${total === 1 ? 'joven registrado' : 'jóvenes registrados'}`}
        </p>
        <Button asChild className="hidden md:inline-flex h-12 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 font-semibold">
          <Link href="/dashboard/jovenes/nuevo"><UserPlus size={20} aria-hidden /> Registrar joven</Link>
        </Button>
      </div>

      {/* Totales: tocar uno filtra la lista */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-3">
        {ESTADOS.map((e) => {
          const activo = filtros.estado === e.key;
          return (
            <button
              key={e.key}
              type="button"
              aria-pressed={activo}
              onClick={() => filtrar({ estado: activo ? 'todos' : e.key })}
              className={cn('flex items-center justify-between gap-2 min-h-14 px-4 rounded-xl border text-left transition-colors', activo ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white hover:border-slate-300')}
            >
              <span className="text-sm text-slate-700">{e.plural}</span>
              <span className="text-xl font-bold tabular-nums">{isLoading ? '–' : (jovenes ?? []).filter((j) => j[e.key]).length}</span>
            </button>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-3 md:p-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" size={20} aria-hidden />
            <Input
              type="search"
              aria-label="Buscar por nombre o celular"
              placeholder="Nombre o celular"
              value={busqueda}
              onChange={(e) => { setBusqueda(e.target.value); setPagina(1); }}
              className="h-12 pl-11 rounded-xl text-base md:text-base bg-slate-50"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            aria-expanded={verFiltros}
            aria-controls="filtros"
            onClick={() => setVerFiltros((v) => !v)}
            className={cn('h-12 px-4 rounded-xl font-semibold', filtrosActivos > 0 && 'border-blue-600 text-blue-800 bg-blue-50')}
          >
            <SlidersHorizontal size={20} aria-hidden />
            <span className="sr-only sm:not-sr-only">Filtros</span>
            {filtrosActivos > 0 && <span>{filtrosActivos}<span className="sr-only"> activos</span></span>}
          </Button>
        </div>

        {verFiltros && (
          <div id="filtros" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
            {camposFiltro.map((campo) => (
              <div key={campo.id}>
                <label htmlFor={`filtro-${campo.id}`} className="block text-sm font-semibold text-slate-700 mb-1">{campo.label}</label>
                <Select value={filtros[campo.id]} onValueChange={(v) => filtrar({ [campo.id]: v })}>
                  <SelectTrigger id={`filtro-${campo.id}`} className="w-full h-12! rounded-xl text-base bg-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="max-h-72">
                    {campo.opciones.map(([valor, texto]) => <SelectItem key={valor} value={valor} className="min-h-11 text-base">{texto}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        )}

        {(filtrosActivos > 0 || busqueda) && !isLoading && (
          <div className="flex items-center justify-between mt-2 -mb-1">
            <p className="text-sm text-slate-600" role="status">{resultado.length} {resultado.length === 1 ? 'encontrado' : 'encontrados'}</p>
            <button type="button" onClick={limpiar} className="inline-flex items-center gap-1.5 min-h-11 px-2 text-sm font-semibold text-blue-800">
              <X size={16} aria-hidden /> Quitar filtros
            </button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-1" role="status" aria-label="Cargando jóvenes">
          {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-20 bg-slate-200/60 rounded-2xl" />)}
        </div>
      ) : total === 0 ? (
        <Vacio icon={Users} titulo="Todavía no hay jóvenes" texto="Registra al primero para empezar.">
          <Button asChild className="h-12 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 font-semibold"><Link href="/dashboard/jovenes/nuevo">Registrar joven</Link></Button>
        </Vacio>
      ) : resultado.length === 0 ? (
        <Vacio icon={Search} titulo="No encontramos a nadie" texto="Prueba con otro nombre o quita los filtros.">
          <Button variant="outline" onClick={limpiar} className="h-12 px-6 rounded-xl font-semibold">Quitar filtros</Button>
        </Vacio>
      ) : (
        <>
          {/* Celular y tablet vertical: tarjetas */}
          <ul className="lg:hidden grid gap-3 md:grid-cols-2">
            {visibles.map((joven) => (
              <li key={joven.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col">
                <div className="flex items-start gap-3">
                  <Inicial nombre={joven.nombre_completo} />
                  <Link href={`/dashboard/jovenes/${joven.id}`} className="flex-1 min-w-0">
                    <span className="block font-bold leading-snug wrap-anywhere">{joven.nombre_completo}</span>
                    <span className="block text-sm text-slate-600 mt-0.5">
                      {calcularEdad(joven.fecha_nacimiento)} años, {nombreGrupo.get(joven.grupo_id ?? '') ?? 'sin grupo'}
                    </span>
                  </Link>
                </div>
                <EstadosBadges joven={joven} className="mt-3 mb-3" />
                <div className="mt-auto pt-2 border-t border-slate-100"><Acciones joven={joven} onEliminar={puedeEliminar ? setPorEliminar : undefined} conTexto /></div>
              </li>
            ))}
          </ul>

          {/* Tablet horizontal y computador: tabla */}
          <div className="hidden lg:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow className="hover:bg-transparent">
                  <Encabezado activo={orden.campo === 'nombre'} asc={orden.asc} onClick={() => ordenar('nombre')} className="pl-5">Nombre</Encabezado>
                  <Encabezado activo={orden.campo === 'edad'} asc={orden.asc} onClick={() => ordenar('edad')}>Edad</Encabezado>
                  <TableHead className="font-semibold text-slate-700">Grupo</TableHead>
                  <TableHead className="font-semibold text-slate-700">Estado espiritual</TableHead>
                  <TableHead className="font-semibold text-slate-700 text-right pr-5">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibles.map((joven) => (
                  <TableRow key={joven.id}>
                    <TableCell className="pl-5 py-3 whitespace-normal">
                      <Link href={`/dashboard/jovenes/${joven.id}`} className="flex items-center gap-3 group">
                        <Inicial nombre={joven.nombre_completo} />
                        <span>
                          <span className="block font-semibold text-base group-hover:text-blue-700 wrap-anywhere">{joven.nombre_completo}</span>
                          <span className="block text-sm text-slate-600">{formatearCelular(joven.celular)}</span>
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell className="text-base tabular-nums">{calcularEdad(joven.fecha_nacimiento)}</TableCell>
                    <TableCell className="text-base whitespace-normal">{nombreGrupo.get(joven.grupo_id ?? '') ?? <span className="text-slate-500">Sin grupo</span>}</TableCell>
                    <TableCell className="whitespace-normal"><EstadosBadges joven={joven} /></TableCell>
                    <TableCell className="pr-3"><Acciones joven={joven} onEliminar={puedeEliminar ? setPorEliminar : undefined} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {totalPaginas > 1 && (
            <nav aria-label="Páginas" className="flex items-center justify-between gap-3">
              <Button variant="outline" className="h-12 px-4 rounded-xl font-semibold" disabled={paginaActual === 1} onClick={() => setPagina(paginaActual - 1)}>
                <ChevronLeft size={18} aria-hidden /> Anterior
              </Button>
              <p className="text-sm text-slate-600" aria-live="polite">{paginaActual} de {totalPaginas}</p>
              <Button variant="outline" className="h-12 px-4 rounded-xl font-semibold" disabled={paginaActual === totalPaginas} onClick={() => setPagina(paginaActual + 1)}>
                Siguiente <ChevronRight size={18} aria-hidden />
              </Button>
            </nav>
          )}
        </>
      )}

      <EliminarJovenDialog joven={porEliminar} onClose={() => setPorEliminar(null)} />
    </div>
  );
}

function Encabezado({ activo, asc, onClick, className, children }: {
  activo: boolean; asc: boolean; onClick: () => void; className?: string; children: React.ReactNode;
}) {
  const Icon = activo && !asc ? ChevronDown : ChevronUp;
  return (
    <TableHead aria-sort={activo ? (asc ? 'ascending' : 'descending') : 'none'} className={className}>
      <button type="button" onClick={onClick} className="inline-flex items-center gap-1 min-h-11 font-semibold text-slate-700">
        {children}<Icon size={16} aria-hidden className={activo ? 'text-blue-700' : 'text-slate-300'} />
      </button>
    </TableHead>
  );
}

function Acciones({ joven, onEliminar, conTexto = false }: { joven: Joven; onEliminar?: (j: Joven) => void; conTexto?: boolean }) {
  const whatsapp = enlaceWhatsApp(joven.celular);
  return (
    <div className={cn('flex items-center gap-1', !conTexto && 'justify-end')}>
      {whatsapp && (
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`Escribir a ${joven.nombre_completo} por WhatsApp`} className={cn(accion, 'text-emerald-700 hover:bg-emerald-50', conTexto && 'w-auto px-2 gap-2 text-sm font-semibold')}>
          <MessageCircle size={20} aria-hidden />{conTexto && 'WhatsApp'}
        </a>
      )}
      {conTexto && <span className="flex-1" />}
      <Link href={`/dashboard/jovenes/${joven.id}/editar`} aria-label={`Editar a ${joven.nombre_completo}`} className={cn(accion, 'text-slate-700 hover:bg-slate-100')}>
        <Pencil size={20} aria-hidden />
      </Link>
      {onEliminar && (
        <button type="button" onClick={() => onEliminar(joven)} aria-label={`Eliminar a ${joven.nombre_completo}`} className={cn(accion, 'text-rose-700 hover:bg-rose-50')}>
          <Trash2 size={20} aria-hidden />
        </button>
      )}
    </div>
  );
}
