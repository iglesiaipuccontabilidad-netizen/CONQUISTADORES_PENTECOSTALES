'use client';

import { useState } from 'react';
import { Check, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useJovenes, useSinGrupo } from '@/hooks/useJovenes';
import { mensajeDeError } from '@/utils/errores';
import { cn } from '@/lib/utils';
import { normalizar } from '@/utils/texto';
import type { Grupo } from '@/types/index';

/** Elegir varios jóvenes y agregarlos al grupo de una vez. */
export default function AgregarJovenesDialog({ grupo, grupos, onClose }: { grupo: Grupo; grupos: Grupo[]; onClose: () => void }) {
  const { jovenes, agregarAGrupo } = useJovenes();
  const { data: usuario } = useCurrentUser();
  const { data: sinGrupo, isLoading: cargandoSinGrupo, error: errorSinGrupo } = useSinGrupo(usuario?.rol === 'lider');
  const [busqueda, setBusqueda] = useState('');
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);

  // Primero quienes no tienen grupo
  // El líder solo ve a los suyos: los que no tienen grupo llegan aparte, con el nombre
  const todos: { id: string; nombre_completo: string; grupo_id?: string | null }[] = [
    ...(jovenes ?? []),
    ...(sinGrupo ?? []).filter((s) => !jovenes?.some((j) => j.id === s.id)),
  ];
  const candidatos = todos
    .filter((j) => j.grupo_id !== grupo.id && normalizar(j.nombre_completo).includes(normalizar(busqueda.trim())))
    .sort((a, b) => Number(!!a.grupo_id) - Number(!!b.grupo_id));

  const alternar = (id: string) =>
    setElegidos((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  // Solo cuenta lo que sigue disponible: otro líder pudo tomar a alguien
  const marcados = elegidos.filter((id) => todos.some((j) => j.id === id && j.grupo_id !== grupo.id));
  const cargando = usuario?.rol === 'lider' && cargandoSinGrupo;

  const agregar = async () => {
    setGuardando(true);
    const fallidos: string[] = [];
    let motivo = '';
    // En tandas: el servidor acepta máximo 200 por petición
    for (let i = 0; i < marcados.length; i += 100) {
      const tanda = marcados.slice(i, i + 100);
      try {
        fallidos.push(...(await agregarAGrupo.mutateAsync({ grupoId: grupo.id, ids: tanda })).rechazados);
      } catch (error) {
        fallidos.push(...tanda);
        motivo = mensajeDeError(error, '');
      }
    }
    setGuardando(false);
    const listos = marcados.length - fallidos.length;
    if (listos) toast.success(listos === 1 ? '1 joven agregado' : `${listos} jóvenes agregados`);
    if (!fallidos.length) return onClose();
    setElegidos(fallidos);
    toast.error(`${fallidos.length === 1 ? '1 joven no se pudo agregar' : `${fallidos.length} jóvenes no se pudieron agregar`}${motivo ? `. ${motivo}` : ''}`);
  };

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardando && onClose()}>
      <DialogContent className="flex flex-col max-h-[85dvh] rounded-2xl p-4 md:p-6">
        <DialogHeader className="text-left pr-8">
          <DialogTitle className="text-xl">Agregar a {grupo.nombre}</DialogTitle>
          <DialogDescription className="text-base text-slate-600">Marca a todos los que quieras agregar.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" size={20} aria-hidden />
          <Input type="search" aria-label="Buscar joven" placeholder="Buscar por nombre" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="h-12 pl-11 rounded-xl text-base md:text-base bg-slate-50" />
        </div>
        <ul className="flex-1 min-h-40 overflow-y-auto -mx-1 px-1">
          {errorSinGrupo && <li role="alert" className="py-3 text-rose-800">No se pudo cargar a los jóvenes sin grupo. Cierra e intenta de nuevo.</li>}
          {candidatos.length === 0 && !errorSinGrupo && <li className="py-8 text-center text-slate-600">{cargando ? 'Cargando…' : busqueda ? 'No encontramos a nadie con ese nombre.' : usuario?.rol === 'lider' ? 'No hay jóvenes sin grupo por agregar.' : 'Todos los jóvenes ya están en este grupo.'}</li>}
          {candidatos.map((j) => {
            const elegido = elegidos.includes(j.id);
            const otro = grupos.find((g) => g.id === j.grupo_id);
            return (
              <li key={j.id}>
                <label className="flex items-center gap-3 min-h-14 px-2 py-2 rounded-xl cursor-pointer hover:bg-slate-50 has-focus-visible:ring-[3px] has-focus-visible:ring-blue-600/30">
                  <input type="checkbox" className="sr-only" checked={elegido} disabled={guardando} onChange={() => alternar(j.id)} />
                  <span aria-hidden className={cn('h-6 w-6 shrink-0 rounded-md border-2 flex items-center justify-center', elegido ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-400')}>{elegido && <Check size={16} strokeWidth={3} />}</span>
                  <span>
                    <span className="block font-semibold leading-snug wrap-anywhere">{j.nombre_completo}</span>
                    <span className="block text-sm text-slate-600">{j.grupo_id ? `Ahora está en ${otro?.nombre ?? 'otro grupo'}` : 'Sin grupo'}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <Button onClick={agregar} disabled={!marcados.length || guardando} className="h-12 shrink-0 rounded-xl text-base font-semibold bg-blue-600 hover:bg-blue-700">
          {guardando ? 'Agregando…' : marcados.length ? `Agregar ${marcados.length}` : 'Agregar'}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
