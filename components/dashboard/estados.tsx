import { cn } from '@/lib/utils';

export const ESTADOS = [
  { key: 'bautizado', label: 'Bautizado', plural: 'Bautizados', clase: 'bg-emerald-50 text-emerald-800' },
  { key: 'sellado', label: 'Sellado', plural: 'Sellados', clase: 'bg-violet-50 text-violet-800' },
  { key: 'servidor', label: 'Servidor', plural: 'Servidores', clase: 'bg-amber-50 text-amber-900' },
  { key: 'simpatizante', label: 'Simpatizante', plural: 'Simpatizantes', clase: 'bg-rose-50 text-rose-800' },
] as const;

export type EstadoKey = (typeof ESTADOS)[number]['key'];

export function EstadosBadges({ joven, className }: { joven: Partial<Record<EstadoKey, boolean>>; className?: string }) {
  const activos = ESTADOS.filter((e) => joven[e.key]);
  if (activos.length === 0) return <span className={cn('text-sm text-slate-500', className)}>Sin estado</span>;
  return (
    <span className={cn('flex flex-wrap gap-1.5', className)}>
      {activos.map((e) => (
        <span key={e.key} className={cn('px-2.5 py-1 rounded-lg text-xs font-semibold', e.clase)}>{e.label}</span>
      ))}
    </span>
  );
}
