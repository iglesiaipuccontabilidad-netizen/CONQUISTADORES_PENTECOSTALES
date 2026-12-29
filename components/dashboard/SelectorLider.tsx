'use client';

import BuscadorPersona from '@/components/dashboard/BuscadorPersona';
import { useJovenes } from '@/hooks/useJovenes';
import { useLideres } from '@/hooks/useLideres';

/** Valor del selector: '' (sin líder), 'u:<cuenta>' o 'j:<joven sin cuenta>'. */
export const valorLider = (grupo?: { lider_id?: string | null; lider_joven_id?: string | null }) =>
  grupo?.lider_id ? `u:${grupo.lider_id}` : grupo?.lider_joven_id ? `j:${grupo.lider_joven_id}` : '';

export const camposLider = (valor: string) => ({
  lider_id: valor.startsWith('u:') ? valor.slice(2) : null,
  lider_joven_id: valor.startsWith('j:') ? valor.slice(2) : null,
});

/** Cualquier persona puede liderar: una cuenta de la app o un joven registrado. */
export default function SelectorLider({ value, onChange, onPendiente }: {
  value: string;
  onChange: (valor: string) => void;
  onPendiente: (pendiente: boolean) => void;
}) {
  const { data: cuentas, isError } = useLideres();
  const { jovenes, isLoading, error } = useJovenes();

  const conCuenta = new Set((cuentas ?? []).map((c) => c.joven_id));
  const personas = [
    ...(cuentas ?? []).map((c) => ({ valor: `u:${c.id}`, nombre: c.nombre_completo || c.email, detalle: 'Tiene acceso a la app' })),
    ...(jovenes ?? []).filter((j) => !conCuenta.has(j.id)).map((j) => ({ valor: `j:${j.id}`, nombre: j.nombre_completo, detalle: 'Joven registrado, sin acceso' })),
  ];

  return (
    <div className="space-y-2">
      <BuscadorPersona etiqueta="Buscar líder" quien="líder" personas={personas} value={value} onChange={onChange} onPendiente={onPendiente} cargando={!cuentas || isLoading} />
      {!value && <p className="text-sm text-slate-600">Sin líder por ahora. Toca un nombre para elegirlo.</p>}
      {(isError || error) && <p role="alert" className="text-sm text-rose-800">No se pudo cargar la lista de personas. Recarga la página.</p>}
    </div>
  );
}
