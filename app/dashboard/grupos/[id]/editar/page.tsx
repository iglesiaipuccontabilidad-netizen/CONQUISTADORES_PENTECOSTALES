'use client';

import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import GrupoForm from '@/components/dashboard/GrupoForm';
import { CargandoFormulario, ErrorCarga } from '@/components/dashboard/estado-ui';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useGrupo, useGrupos } from '@/hooks/useGrupos';

export default function EditarGrupoPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: grupo, isPending, error, refetch } = useGrupo(id);
  const { updateGrupo } = useGrupos();
  const { data: usuario, isPending: cargandoUsuario } = useCurrentUser();

  if (isPending || cargandoUsuario) return <CargandoFormulario />;
  if (!grupo) return <ErrorCarga error={error} onRetry={() => refetch()} />;

  const detalle = `/dashboard/grupos/${id}`;
  return (
    <>
      <h1 className="sr-only">Editar {grupo.nombre}</h1>
      <GrupoForm
        grupo={grupo}
        esAdmin={usuario?.rol === 'admin'}
        textoGuardar="Guardar cambios"
        onCancelar={() => router.push(detalle)}
        onGuardar={async (datos) => {
          await updateGrupo.mutateAsync({ id, data: datos });
          toast.success('Cambios guardados');
          router.push(detalle);
        }}
      />
    </>
  );
}
