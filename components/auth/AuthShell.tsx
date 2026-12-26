import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

/** Marco de las pantallas de ingreso y contraseña. */
export default function AuthShell({ titulo, texto, children }: { titulo: string; texto?: string; children: React.ReactNode }) {
  return (
    <main className="min-h-dvh w-full flex flex-col items-center justify-center px-4 py-8 bg-[#0a0f18] text-white">
      <div className="w-full max-w-md">
        <Link href="/" className="mx-auto w-fit flex flex-col items-center mb-7">
          <span className="h-16 w-16 rounded-2xl bg-[#00338D] flex items-center justify-center"><ShieldCheck size={34} aria-hidden /></span>
          <span className="mt-3 text-xl font-bold">Conquistadores</span>
        </Link>
        <div className="bg-slate-900 border border-white/10 rounded-2xl p-5 sm:p-8">
          <h1 className="text-2xl font-bold">{titulo}</h1>
          {texto && <p className="mt-1.5 text-slate-300">{texto}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </main>
  );
}

export const campoOscuro = 'h-12 rounded-xl text-base md:text-base bg-white/5 border-white/25 text-white placeholder:text-slate-400 focus-visible:border-blue-400';
export const botonPrincipal = 'w-full h-12 rounded-xl text-base font-semibold bg-blue-600 hover:bg-blue-500 text-white';
export const enlaceOscuro = 'inline-flex items-center min-h-11 font-semibold text-blue-300 hover:text-blue-200';
export const avisoError = 'text-rose-100 bg-rose-950 border border-rose-800 rounded-xl px-4 py-3';
