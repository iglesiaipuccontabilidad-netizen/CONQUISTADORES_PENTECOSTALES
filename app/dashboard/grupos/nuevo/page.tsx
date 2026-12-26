'use client';

import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { toast } from 'sonner';
import GrupoForm from '@/components/dashboard/GrupoForm';
import { CargandoFormulario, Vacio, Volver } from '@/components/dashboard/estado-ui';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useGrupos } from '@/hooks/useGrupos';

export default function NuevoGrupoPage() {
  const router = useRouter();
  const { createGrupo } = useGrupos();
  const { data: usuario, isPending } = useCurrentUser();

  if (isPending) return <CargandoFormulario />;
  if (usuario?.rol !== 'admin') {
    return (
      <>
        <Volver href="/dashboard/grupos">Grupos</Volver>
        <Vacio icon={Lock} titulo="Solo un administrador puede crear grupos" texto="Pídele a un administrador que lo cree y te asigne como líder." />
      </>
    );
  }

  return (
    <>
      <h1 className="sr-only">Crear grupo</h1>
      <GrupoForm
        esAdmin
        textoGuardar="Crear grupo"
        onCancelar={() => router.push('/dashboard/grupos')}
        onGuardar={async (datos) => {
          const { data } = await createGrupo.mutateAsync({ ...datos, estado: 'activo' });
          toast.success('Grupo creado. Ahora agrega a los jóvenes.');
          router.push(data.data?.id ? `/dashboard/grupos/${data.data.id}` : '/dashboard/grupos');
        }}
      />
    </>
  );
}
