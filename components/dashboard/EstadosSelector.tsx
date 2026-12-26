import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ESTADOS, type EstadoKey } from './estados';

/** Casillas grandes para el estado espiritual; se pueden marcar varias. */
export default function EstadosSelector({ valor, onChange, disabled }: {
  valor: Record<EstadoKey, boolean>;
  onChange: (key: EstadoKey, marcado: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(10.5rem,1fr))] gap-3">
      {ESTADOS.map(({ key, label }) => (
        <label
          key={key}
          className={cn(
            'flex items-center gap-2.5 min-h-14 px-3 rounded-xl border-2 cursor-pointer transition-colors has-focus-visible:ring-[3px] has-focus-visible:ring-blue-600/30',
            valor[key] ? 'border-blue-600 bg-blue-50 text-blue-900' : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300',
          )}
        >
          <input
            type="checkbox"
            className="sr-only"
            checked={valor[key]}
            disabled={disabled}
            onChange={(e) => onChange(key, e.target.checked)}
          />
          <span aria-hidden className={cn('h-6 w-6 shrink-0 rounded-md border-2 flex items-center justify-center', valor[key] ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-400 bg-white')}>
            {valor[key] && <Check size={16} strokeWidth={3} />}
          </span>
          <span className="font-semibold">{label}</span>
        </label>
      ))}
    </div>
  );
}
