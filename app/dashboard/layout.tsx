'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useProtectedRoute } from '@/hooks/useProtectedRoute';
import Sidebar from '@/components/dashboard/Sidebar';
import BottomNav from '@/components/dashboard/BottomNav';
import { AvisoPantalla } from '@/components/AvisoPantalla';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useLogout } from '@/hooks/useLogout';
import { Skeleton } from '@/components/ui/skeleton';

const TITULOS: Record<string, string> = {
  dashboard: 'Inicio',
  jovenes: 'Jóvenes',
  grupos: 'Grupos',
  configuracion: 'Ajustes',
  reportes: 'Reportes',
  estadisticas: 'Estadísticas',
  logs: 'Actividad',
  usuarios: 'Usuarios',
  'por-confirmar': 'Por confirmar',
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
  const { data: usuario } = useCurrentUser();
  const cerrarSesion = useLogout();
  const router = useRouter();
  const temporal = !!usuario?.debe_cambiar_contrasena;

  useEffect(() => {
    if (temporal) router.replace('/cambiar-contrasena');
  }, [temporal, router]);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 0);
    return () => clearTimeout(timer);
  }, []);

  const cargando = !mounted || isLoading;
  if ((!cargando && !isAuthenticated) || temporal) return null;
  if (usuario?.estado && usuario.estado !== 'activo') {
    return (
      <AvisoPantalla titulo="Tu cuenta está desactivada" texto="Comunícate con un administrador para volver a entrar.">
        <Button onClick={cerrarSesion} className="h-12 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-base font-semibold">Cerrar sesión</Button>
      </AvisoPantalla>
    );
  }
  const sinPermisos = !!usuario && usuario.rol !== 'admin' && usuario.rol !== 'lider';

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

        {/* key: cada sección empieza arriba. relative: sin él, los textos sr-only alargan la página entera */}
        <main key={pathname} className="relative flex-1 overflow-y-auto custom-scrollbar">
          <div className="mx-auto w-full px-4 py-5 md:px-8 md:py-8 max-w-[1400px]">
            {cargando ? (
              <div className="space-y-4" role="status" aria-label="Cargando">
                <Skeleton className="h-28 w-full bg-slate-200/60 rounded-2xl" />
                {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full bg-slate-200/60 rounded-2xl" />)}
              </div>
            ) : (
              <>
                {sinPermisos && (
                  <p role="status" className="mb-4 text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                    Tu cuenta todavía no es de líder. Pídele a un administrador que te dé permiso para ver y editar jóvenes.
                  </p>
                )}
                {children}
              </>
            )}
          </div>
        </main>

        {!cargando && <BottomNav />}
      </div>
    </div>
  );
}
