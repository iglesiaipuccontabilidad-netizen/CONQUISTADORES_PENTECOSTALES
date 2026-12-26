'use client';

import Link from 'next/link';
import { ChevronRight, Plus, UserCheck, Users } from 'lucide-react';
import { ErrorCarga, Vacio } from '@/components/dashboard/estado-ui';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useGrupos } from '@/hooks/useGrupos';
import { useJovenes } from '@/hooks/useJovenes';

export default function GruposPage() {
  const { grupos, isLoading, error, refetch } = useGrupos();
  const { jovenes } = useJovenes();
  const { data: usuario } = useCurrentUser();
  const esAdmin = usuario?.rol === 'admin';

  if (error) return <ErrorCarga error={error} onRetry={() => refetch()} />;

  const total = grupos?.length ?? 0;
  const sinGrupo = (jovenes ?? []).filter((j) => !j.grupo_id).length;

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between gap-3 min-h-12">
        <h1 className="sr-only">Grupos</h1>
        <p className="text-slate-600">{isLoading ? 'Cargando…' : `${total} ${total === 1 ? 'grupo' : 'grupos'}`}</p>
        {esAdmin && (
          <Button asChild className="h-12 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-base font-semibold">
            <Link href="/dashboard/grupos/nuevo"><Plus aria-hidden /> Crear grupo</Link>
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Cargando grupos">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-36 bg-slate-200/60 rounded-2xl" />)}
        </div>
      ) : total === 0 ? (
        <Vacio icon={UserCheck} titulo="Todavía no hay grupos" texto={esAdmin ? 'Crea el primero y asígnale un líder.' : 'Cuando un administrador te asigne uno, aparecerá aquí.'} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {grupos!.map((grupo) => (
            <li key={grupo.id}>
              <Link href={`/dashboard/grupos/${grupo.id}`} className="h-full flex flex-col bg-white border border-slate-200 rounded-2xl p-5 hover:border-blue-400 active:bg-slate-50 transition-colors">
                <span className="flex items-start justify-between gap-3">
                  <span className="text-lg font-bold leading-snug">{grupo.nombre}</span>
                  <ChevronRight size={20} className="shrink-0 mt-0.5 text-slate-400" aria-hidden />
                </span>
                {grupo.descripcion && <span className="mt-1 text-slate-600 line-clamp-2">{grupo.descripcion}</span>}
                <span className="mt-auto pt-4 flex flex-wrap gap-x-5 gap-y-1 text-slate-700">
                  <span className="inline-flex items-center gap-2"><Users size={18} className="text-blue-600" aria-hidden />{grupo.integrantes_count ?? 0} {grupo.integrantes_count === 1 ? 'joven' : 'jóvenes'}</span>
                  <span className="inline-flex items-center gap-2"><UserCheck size={18} className="text-blue-600" aria-hidden />{grupo.lider?.nombre_completo ?? 'Sin líder'}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {sinGrupo > 0 && (
        <Link href="/dashboard/jovenes?grupo=sin-grupo" className="flex items-center justify-between gap-3 min-h-14 px-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 font-semibold">
          {sinGrupo === 1 ? '1 joven no tiene grupo' : `${sinGrupo} jóvenes no tienen grupo`}
          <ChevronRight size={20} aria-hidden />
        </Link>
      )}
    </div>
  );
}
