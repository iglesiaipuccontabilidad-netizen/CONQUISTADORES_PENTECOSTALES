import type { Metadata } from 'next';
import Link from 'next/link';
import { AvisoPantalla } from '@/components/AvisoPantalla';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Página no encontrada' };

export default function NotFound() {
  return (
    <AvisoPantalla titulo="No encontramos esta página" texto="Puede que el enlace esté mal escrito o que la página ya no exista.">
      <Button asChild className="h-12 px-6 rounded-xl text-base font-semibold bg-blue-600 hover:bg-blue-700 text-white">
        <Link href="/">Ir al inicio</Link>
      </Button>
    </AvisoPantalla>
  );
}
