import Link from 'next/link';
import { AlertCircle, ArrowLeft, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { estadoDeError, mensajeDeError } from '@/utils/errores';

/** Mensaje para listas vacías, con una acción opcional. */
export function Vacio({ icon: Icon, titulo, texto, children }: {
  icon: LucideIcon; titulo: string; texto?: string; children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center px-6 py-10 bg-white border border-slate-200 rounded-2xl">
      <Icon size={32} className="text-slate-400" aria-hidden />
      <h2 className="mt-3 text-lg font-bold text-slate-900">{titulo}</h2>
      {texto && <p className="mt-1 text-slate-600 max-w-sm">{texto}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

/** Error de carga: explica si no existe o no hay permiso; si no, ofrece reintentar. */
export function ErrorCarga({ error, onRetry }: { error?: unknown; onRetry: () => void }) {
  const estado = estadoDeError(error);
  if (estado === 404 || estado === 403) {
    return (
      <div role="alert">
        <Vacio
          icon={AlertCircle}
          titulo={estado === 404 ? 'No lo encontramos' : 'No tienes acceso'}
          texto={estado === 404 ? 'Puede que lo hayan eliminado o que el enlace esté mal.' : mensajeDeError(error, 'Pídele permiso a un administrador.')}
        >
          <Button asChild className="h-12 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 font-semibold"><Link href="/dashboard">Ir al inicio</Link></Button>
        </Vacio>
      </div>
    );
  }
  return (
    <div role="alert">
      <Vacio icon={AlertCircle} titulo="No se pudo cargar la información" texto="Revisa tu conexión e intenta de nuevo.">
        <Button onClick={onRetry} className="h-12 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 font-semibold">Reintentar</Button>
      </Vacio>
    </div>
  );
}

export function CargandoFormulario() {
  return (
    <div role="status" aria-label="Cargando" className="max-w-3xl mx-auto space-y-4">
      <Skeleton className="h-80 bg-slate-200/60 rounded-2xl" />
      <Skeleton className="h-52 bg-slate-200/60 rounded-2xl" />
    </div>
  );
}

/** Enlace para volver a la lista de la que se vino. */
export function Volver({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 min-h-11 pr-3 -mt-2 font-semibold text-blue-800">
      <ArrowLeft size={18} aria-hidden /> {children}
    </Link>
  );
}
