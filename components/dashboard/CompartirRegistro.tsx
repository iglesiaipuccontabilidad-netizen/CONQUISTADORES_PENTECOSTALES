'use client';

import { Copy, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

const boton = 'h-12 px-5 rounded-xl text-base font-semibold';

export const enlaceRegistro = () => (typeof window === 'undefined' ? '' : `${window.location.origin}/registro`);

/** Enviar a los jóvenes el enlace para registrarse o actualizar sus datos. */
export default function CompartirRegistro() {
  const enlace = enlaceRegistro();
  const mensaje = `Regístrate o actualiza tus datos en Conquistadores Pentecostales: ${enlace}`;
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(mensaje);
      toast.success('Enlace copiado');
    } catch {
      toast.error('No se pudo copiar. Mantén presionado el enlace para copiarlo.');
    }
  };
  return (
    <div className="flex flex-wrap gap-3">
      <Button asChild className={`${boton} bg-emerald-700 hover:bg-emerald-800 text-white`}>
        <a href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden /> Enviar por WhatsApp</a>
      </Button>
      <Button type="button" variant="outline" onClick={copiar} className={boton}><Copy aria-hidden /> Copiar enlace</Button>
    </div>
  );
}
