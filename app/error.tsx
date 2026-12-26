'use client';

import { useEffect } from 'react';
import { AvisoPantalla } from '@/components/AvisoPantalla';
import { Button } from '@/components/ui/button';

export default function ErrorGeneral({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <AvisoPantalla titulo="Algo falló" texto="No pudimos mostrar esta pantalla. Intenta de nuevo.">
      <Button onClick={reset} className="h-12 px-6 rounded-xl text-base font-semibold bg-blue-600 hover:bg-blue-700 text-white">
        Reintentar
      </Button>
    </AvisoPantalla>
  );
}
