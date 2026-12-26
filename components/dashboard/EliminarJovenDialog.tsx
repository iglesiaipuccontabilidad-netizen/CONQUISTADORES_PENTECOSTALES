'use client';

import { toast } from 'sonner';
import ConfirmarDialog from './ConfirmarDialog';
import { useJovenes } from '@/hooks/useJovenes';
import { mensajeDeError } from '@/utils/errores';

export default function EliminarJovenDialog({ joven, onClose, onDeleted }: {
  joven: { id: string; nombre_completo: string } | null;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const { deleteJoven } = useJovenes();
  if (!joven) return null;
  return (
    <ConfirmarDialog
      titulo={`¿Eliminar a ${joven.nombre_completo}?`}
      texto="Dejará de aparecer en las listas, los grupos y los cumpleaños."
      accion="Sí, eliminar"
      enCurso="Eliminando…"
      onClose={onClose}
      onConfirmar={async () => {
        try {
          await deleteJoven.mutateAsync(joven.id);
          toast.success(`${joven.nombre_completo} ya no está en la lista`);
          onClose();
          onDeleted?.();
        } catch (error) {
          toast.error(mensajeDeError(error, 'No se pudo eliminar. Intenta de nuevo.'));
        }
      }}
    />
  );
}
