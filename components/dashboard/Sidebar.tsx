'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, UserPlus } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/hooks/useAuth';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useLogout } from '@/hooks/useLogout';
import { cn } from '@/lib/utils';
import { isActive, navItems, NUEVO_JOVEN } from './nav-items';

/** Menú lateral: compacto en tablet (ícono y nombre), completo desde xl. */
export default function Sidebar() {
  const pathname = usePathname();
  const { session } = useAuth();
  const logout = useLogout();
  const email = session?.user?.email;
  const { data: usuario } = useCurrentUser();
  const secciones = navItems.filter((item) => !item.soloAdmin || usuario?.rol === 'admin');

  const itemBase =
    'flex flex-col xl:flex-row items-center gap-1 xl:gap-3.5 px-1 xl:px-4 py-2 xl:py-3 min-h-14 xl:min-h-12 justify-center xl:justify-start rounded-xl text-xs xl:text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-400';

  return (
    <aside className="h-full flex flex-col bg-slate-950 text-white">
      <Link href="/dashboard" className="flex items-center justify-center xl:justify-start gap-3.5 px-3 xl:px-6 py-5 xl:py-7">
        <span className="h-11 w-11 bg-[#00338D] rounded-xl flex items-center justify-center shrink-0">
          <Logo size={30} />
        </span>
        <span className="hidden xl:block">
          <span className="block text-lg font-bold leading-tight">Conquistadores</span>
          <span className="block text-sm text-slate-300">Pentecostales</span>
        </span>
        <span className="sr-only xl:hidden">Conquistadores Pentecostales</span>
      </Link>

      <nav aria-label="Principal" className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-2 xl:px-4 space-y-1">
        <Link
          href={NUEVO_JOVEN}
          aria-current={pathname === NUEVO_JOVEN ? 'page' : undefined}
          className={cn(itemBase, 'bg-blue-600 text-white hover:bg-blue-500 mb-3')}
        >
          <UserPlus size={20} aria-hidden />
          Registrar
        </Link>
        {secciones.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(itemBase, active ? 'bg-white/15 text-white' : 'text-slate-300 hover:text-white hover:bg-white/5')}
            >
              <Icon size={20} aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="p-2 xl:p-4 space-y-1 border-t border-white/10">
        {email && <p className="hidden xl:block px-4 py-2 text-sm text-slate-300 truncate">{email}</p>}
        <button type="button" onClick={logout} className={cn(itemBase, 'w-full text-slate-300 hover:text-rose-300 hover:bg-rose-500/10')}>
          <LogOut size={20} aria-hidden />
          <span className="xl:hidden">Salir</span>
          <span className="hidden xl:inline">Cerrar sesión</span>
        </button>
      </div>
    </aside>
  );
}
