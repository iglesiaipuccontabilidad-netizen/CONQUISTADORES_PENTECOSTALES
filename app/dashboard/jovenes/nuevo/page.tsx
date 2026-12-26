'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import JovenForm from '@/components/dashboard/JovenForm';
import { CargandoFormulario, ErrorCarga } from '@/components/dashboard/estado-ui';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useGrupos } from '@/hooks/useGrupos';
import { useJovenes } from '@/hooks/useJovenes';

export default function NuevoJovenPage() {
  const router = useRouter();
  const { createJovenPublic } = useJovenes();
  const { grupos, isLoading: cargandoGrupos, error, refetch } = useGrupos();
  const { data: usuario, isLoading: cargandoUsuario } = useCurrentUser();

  if (cargandoGrupos || cargandoUsuario) return <CargandoFormulario />;
  // Sin la lista de grupos, el joven quedaría guardado sin grupo
  if (error) return <ErrorCarga error={error} onRetry={() => refetch()} />;

  return (
    <>
      <h1 className="sr-only">Registrar joven</h1>
      <JovenForm
        grupos={grupos ?? []}
        esAdmin={usuario?.rol === 'admin'}
        textoGuardar="Registrar joven"
        onCancelar={() => router.push('/dashboard/jovenes')}
        onGuardar={async (datos) => {
          await createJovenPublic.mutateAsync({ ...datos, consentimiento_datos_personales: true });
          toast.success(`${datos.nombre_completo} quedó registrado`);
          router.push('/dashboard/jovenes');
        }}
      />
    </>
  );
}
