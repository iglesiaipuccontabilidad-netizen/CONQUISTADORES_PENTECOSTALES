'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/** Pide confirmación antes de una acción difícil de deshacer. */
export default function ConfirmarDialog({ titulo, texto, accion, enCurso, onConfirmar, onClose }: {
  titulo: string; texto: string; accion: string; enCurso: string;
  onConfirmar: () => Promise<void>; onClose: () => void;
}) {
  const [ocupado, setOcupado] = useState(false);
  const confirmar = async () => {
    setOcupado(true);
    try { await onConfirmar(); } finally { setOcupado(false); }
  };
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !ocupado && onClose()}>
      <DialogContent className="rounded-2xl" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle className="text-xl">{titulo}</DialogTitle>
          <DialogDescription className="text-base text-slate-600">{texto}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-2 gap-3">
          <Button variant="outline" className="h-12 rounded-xl text-base font-semibold" onClick={onClose} disabled={ocupado}>Cancelar</Button>
          <Button className="h-12 rounded-xl text-base font-semibold bg-rose-700 hover:bg-rose-800 text-white" onClick={confirmar} disabled={ocupado}>{ocupado ? enCurso : accion}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
