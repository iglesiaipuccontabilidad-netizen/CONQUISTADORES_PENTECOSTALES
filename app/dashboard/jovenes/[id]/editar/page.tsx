'use client';

import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import JovenForm from '@/components/dashboard/JovenForm';
import { CargandoFormulario, ErrorCarga } from '@/components/dashboard/estado-ui';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useGrupos } from '@/hooks/useGrupos';
import { useJoven, useJovenes } from '@/hooks/useJovenes';

export default function EditarJovenPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: joven, isPending, error, refetch } = useJoven(id);
  const { updateJoven } = useJovenes();
  const { grupos, isLoading: cargandoGrupos, error: errorGrupos, refetch: recargarGrupos } = useGrupos();
  const { data: usuario, isLoading: cargandoUsuario } = useCurrentUser();

  if (isPending || cargandoGrupos || cargandoUsuario) return <CargandoFormulario />;
  if (!joven || errorGrupos) return <ErrorCarga error={error ?? errorGrupos} onRetry={() => { refetch(); recargarGrupos(); }} />;

  const ficha = `/dashboard/jovenes/${id}`;
  return (
    <>
      <h1 className="sr-only">Editar a {joven.nombre_completo}</h1>
      <JovenForm
        joven={joven}
        grupos={grupos ?? []}
        esAdmin={usuario?.rol === 'admin'}
        textoGuardar="Guardar cambios"
        onCancelar={() => router.push(ficha)}
        onGuardar={async (datos) => {
          await updateJoven.mutateAsync({ id, data: datos });
          toast.success('Cambios guardados');
          router.push(ficha);
        }}
      />
    </>
  );
}
