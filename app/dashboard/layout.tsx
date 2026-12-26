'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useProtectedRoute } from '@/hooks/useProtectedRoute';
import Sidebar from '@/components/dashboard/Sidebar';
import BottomNav from '@/components/dashboard/BottomNav';
import { Skeleton } from '@/components/ui/skeleton';

const TITULOS: Record<string, string> = {
  dashboard: 'Inicio',
  jovenes: 'Jóvenes',
  grupos: 'Grupos',
  configuracion: 'Ajustes',
  reportes: 'Reportes',
  estadisticas: 'Estadísticas',
  logs: 'Actividad',
  cumpleanos: 'Cumpleaños',
};

function tituloDe(pathname: string | null): string {
  const [seccion = 'dashboard', detalle, accion] = (pathname ?? '').split('/').filter(Boolean).slice(1);
  if (accion === 'editar') return seccion === 'grupos' ? 'Editar grupo' : 'Editar joven';
  if (detalle === 'nuevo') return seccion === 'grupos' ? 'Crear grupo' : 'Registrar joven';
  if (detalle) return seccion === 'grupos' ? 'Grupo' : 'Ficha del joven';
  return TITULOS[seccion] ?? 'Conquistadores';
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthenticated } = useProtectedRoute();
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 0);
    return () => clearTimeout(timer);
  }, []);

  const cargando = !mounted || isLoading;
  if (!cargando && !isAuthenticated) return null;

  return (
    <div className="flex h-dvh bg-slate-50 text-slate-900 overflow-hidden font-sans">
      <div className="hidden md:block w-24 xl:w-64 h-full shrink-0 bg-slate-950">
        {!cargando && <Sidebar />}
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="shrink-0 h-14 md:h-16 border-b border-slate-200 bg-white px-4 md:px-8 flex items-center">
          {cargando ? <Skeleton className="h-6 w-32 bg-slate-100" /> : (
            <p className="text-lg md:text-xl font-bold">{tituloDe(pathname)}</p>
          )}
        </header>

        {/* key: cada sección empieza arriba */}
        <main key={pathname} className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="mx-auto w-full px-4 py-5 md:px-8 md:py-8 max-w-[1400px]">
            {cargando ? (
              <div className="space-y-4" role="status" aria-label="Cargando">
                <Skeleton className="h-28 w-full bg-slate-200/60 rounded-2xl" />
                {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full bg-slate-200/60 rounded-2xl" />)}
              </div>
            ) : children}
          </div>
        </main>

        {!cargando && <BottomNav />}
      </div>
    </div>
  );
}
