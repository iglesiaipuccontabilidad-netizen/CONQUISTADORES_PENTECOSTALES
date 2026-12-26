import type { ReactNode } from 'react';
import { Logo } from '@/components/Logo';

/** Pantalla completa con un aviso y una sola acción. */
export function AvisoPantalla({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) {
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center gap-6 bg-slate-50 px-6 text-center">
      <span className="h-16 w-16 rounded-2xl bg-[#00338D] flex items-center justify-center">
        <Logo size={42} />
      </span>
      <div className="max-w-sm space-y-2">
        <h1 className="text-2xl font-bold text-slate-900">{titulo}</h1>
        <p className="text-base text-slate-600">{texto}</p>
      </div>
      {children}
    </main>
  );
}
