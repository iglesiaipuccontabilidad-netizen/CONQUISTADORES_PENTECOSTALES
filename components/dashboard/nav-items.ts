import {
  Activity, BarChart3, Cake, ClipboardCheck, FileText, Home, Settings, ShieldCheck, UserCheck, UserPlus, Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  soloAdmin?: boolean;
}

export const NUEVO_JOVEN = '/dashboard/jovenes/nuevo';

export const navItems: NavItem[] = [
  { href: '/dashboard', label: 'Inicio', icon: Home },
  { href: '/dashboard/jovenes', label: 'Jóvenes', icon: Users },
  { href: '/dashboard/grupos', label: 'Grupos', icon: UserCheck },
  { href: '/dashboard/cumpleanos', label: 'Cumpleaños', icon: Cake },
  { href: '/dashboard/reportes', label: 'Reportes', icon: FileText },
  { href: '/dashboard/estadisticas', label: 'Estadísticas', icon: BarChart3 },
  { href: '/dashboard/logs', label: 'Actividad', icon: Activity },
  { href: '/dashboard/por-confirmar', label: 'Por confirmar', icon: ClipboardCheck, soloAdmin: true },
  { href: '/dashboard/usuarios', label: 'Usuarios', icon: ShieldCheck, soloAdmin: true },
  { href: '/dashboard/configuracion', label: 'Ajustes', icon: Settings },
];

const porRuta = (href: string) => navItems.find((item) => item.href === href)!;

/** Barra inferior del celular; el resto de secciones va en "Más". */
export const bottomItems: NavItem[] = [
  porRuta('/dashboard'),
  porRuta('/dashboard/jovenes'),
  { href: NUEVO_JOVEN, label: 'Registrar', icon: UserPlus },
  porRuta('/dashboard/grupos'),
];

export const moreItems = navItems.filter(
  (item) => !bottomItems.some((b) => b.href === item.href)
);

export function isActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === '/dashboard') return pathname === href;
  if (href === '/dashboard/jovenes' && pathname === NUEVO_JOVEN) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}
