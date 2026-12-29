'use client';

import { useEffect, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { dibujarTarjeta } from '@/utils/tarjeta';

const boton = 'h-12 rounded-xl text-base font-semibold';

/** Vista previa de la tarjeta de cumpleaños, para compartirla o descargarla. */
export default function TarjetaCumpleanos({ joven, onClose }: { joven: { id: string; nombre_completo: string }; onClose: () => void }) {
  const [imagen, setImagen] = useState<{ url: string; archivo: File } | null>(null);
  const [error, setError] = useState(false);
  const nombreArchivo = `cumpleanos-${joven.nombre_completo.trim().replace(/\s+/g, '-')}.png`;

  useEffect(() => {
    let vigente = true;
    let url = '';
    dibujarTarjeta(joven.nombre_completo, joven.id).then(
      (blob) => {
        if (!vigente) return;
        url = URL.createObjectURL(blob);
        setImagen({ url, archivo: new File([blob], nombreArchivo, { type: 'image/png' }) });
      },
      () => vigente && setError(true),
    );
    return () => {
      vigente = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [joven.id, joven.nombre_completo, nombreArchivo]);

  const puedeCompartir = !!imagen && typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [imagen.archivo] });
  const compartir = () =>
    navigator.share({ files: [imagen!.archivo] }).catch((e: Error) => {
      if (e.name !== 'AbortError') toast.error('No se pudo compartir. Descarga la imagen.');
    });

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl p-4">
        <DialogHeader className="text-left pr-8">
          <DialogTitle className="text-xl">Tarjeta de cumpleaños</DialogTitle>
          <DialogDescription className="sr-only">Imagen para compartir</DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-rose-800">No se pudo crear la imagen en este celular.</p>
        ) : !imagen ? (
          <p role="status" className="py-16 text-center text-slate-600">Creando la tarjeta…</p>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- imagen creada en el navegador
          <img src={imagen.url} alt={`Tarjeta de cumpleaños de ${joven.nombre_completo}`} className="mx-auto max-h-[55dvh] w-auto rounded-xl" />
        )}
        {imagen && (
          <div className="grid gap-3 sm:grid-cols-2">
            {puedeCompartir && <Button onClick={compartir} className={`${boton} bg-blue-600 hover:bg-blue-700`}><Share2 aria-hidden /> Compartir</Button>}
            <Button asChild variant="outline" className={boton}><a href={imagen.url} download={nombreArchivo}><Download aria-hidden /> Descargar</a></Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
