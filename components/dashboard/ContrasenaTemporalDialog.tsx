'use client';

import { Copy, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export interface Credencial {
  nombre: string;
  email: string;
  contrasena: string;
}

/** Muestra la contraseña temporal una sola vez. */
export default function ContrasenaTemporalDialog({ credencial, onClose }: { credencial: Credencial; onClose: () => void }) {
  const mensaje = `Hola ${credencial.nombre}. Ya puedes entrar a Conquistadores:\n${window.location.origin}/login\nCorreo: ${credencial.email}\nContraseña temporal: ${credencial.contrasena}`;
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(mensaje);
      toast.success('Datos copiados');
    } catch {
      toast.error('No se pudo copiar. Anota la contraseña.');
    }
  };
  const boton = 'h-12 rounded-xl text-base font-semibold';

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onClose()}>
      <DialogContent className="rounded-2xl" showCloseButton={false} onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl">Contraseña temporal</DialogTitle>
          <DialogDescription className="text-base text-slate-600">Envíasela a {credencial.nombre}. No se volverá a mostrar.</DialogDescription>
        </DialogHeader>
        <p data-testid="clave" className="text-center text-2xl font-bold font-mono tracking-wider py-4 rounded-xl bg-slate-100 select-all">{credencial.contrasena}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Button asChild className={`${boton} bg-emerald-700 hover:bg-emerald-800 text-white`}>
            <a href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden /> Enviar por WhatsApp</a>
          </Button>
          <Button variant="outline" onClick={copiar} className={boton}><Copy aria-hidden /> Copiar</Button>
        </div>
        <Button variant="outline" onClick={onClose} className={boton}>Listo</Button>
      </DialogContent>
    </Dialog>
  );
}
