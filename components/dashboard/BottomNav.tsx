'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, LogOut, Menu } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useLogout } from '@/hooks/useLogout';
import { cn } from '@/lib/utils';
import { bottomItems, isActive, moreItems, NUEVO_JOVEN } from './nav-items';

/** Navegación inferior del celular. */
export default function BottomNav() {
  const pathname = usePathname();
  const logout = useLogout();
  const [open, setOpen] = useState(false);
  const { data: usuario } = useCurrentUser();
  const opciones = moreItems.filter((item) => !item.soloAdmin || usuario?.rol === 'admin');
  const moreActive = opciones.some((item) => isActive(pathname, item.href));

  const tab = 'flex flex-col items-center justify-center gap-1 min-h-16 text-xs font-semibold';
  const row = 'flex w-full items-center gap-4 min-h-14 px-3 rounded-xl text-base font-semibold text-slate-800 active:bg-slate-100';

  return (
    <>
      <nav aria-label="Principal" className="md:hidden shrink-0 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] z-30">
        {bottomItems.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={cn(tab, active ? 'text-blue-700' : 'text-slate-600')}>
              <span className={cn('flex items-center justify-center h-8 w-12 rounded-full', href === NUEVO_JOVEN ? 'bg-blue-600 text-white' : active && 'bg-blue-100')}>
                <Icon size={21} aria-hidden />
              </span>
              {label}
            </Link>
          );
        })}
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open} className={cn(tab, moreActive ? 'text-blue-700' : 'text-slate-600')}>
          <span className={cn('flex items-center justify-center h-8 w-12 rounded-full', moreActive && 'bg-blue-100')}>
            <Menu size={21} aria-hidden />
          </span>
          Más
        </button>
      </nav>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-auto bottom-0 translate-y-0 max-w-full rounded-t-3xl rounded-b-none border-0 p-4 pt-6 pb-[calc(1rem+env(safe-area-inset-bottom))] gap-1 bg-white">
          <DialogTitle className="px-3 pb-2 text-lg">Más opciones</DialogTitle>
          <DialogDescription className="sr-only">Otras secciones y cierre de sesión</DialogDescription>
          {opciones.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={isActive(pathname, href) ? 'page' : undefined}
              className={cn(row, isActive(pathname, href) && 'bg-blue-50 text-blue-700')}
            >
              <Icon size={22} aria-hidden />
              <span className="flex-1">{label}</span>
              <ChevronRight size={18} className="text-slate-400" aria-hidden />
            </Link>
          ))}
          <button type="button" onClick={logout} className={cn(row, 'text-rose-700 mt-1')}>
            <LogOut size={22} aria-hidden />
            Cerrar sesión
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}
