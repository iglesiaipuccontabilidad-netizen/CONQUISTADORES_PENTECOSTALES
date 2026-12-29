'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { useJovenes } from '@/hooks/useJovenes';
import { useLideres } from '@/hooks/useLideres';
import { normalizar } from '@/utils/texto';

/** Valor del selector: '' (sin líder), 'u:<cuenta>' o 'j:<joven sin cuenta>'. */
export const valorLider = (grupo?: { lider_id?: string | null; lider_joven_id?: string | null }) =>
  grupo?.lider_id ? `u:${grupo.lider_id}` : grupo?.lider_joven_id ? `j:${grupo.lider_joven_id}` : '';

export const camposLider = (valor: string) => ({
  lider_id: valor.startsWith('u:') ? valor.slice(2) : null,
  lider_joven_id: valor.startsWith('j:') ? valor.slice(2) : null,
});

/** Cualquier persona puede liderar: una cuenta de la app o un joven registrado. */
export default function SelectorLider({ id, value, onChange }: { id?: string; value: string; onChange: (valor: string) => void }) {
  const { data: cuentas, isError } = useLideres();
  const { jovenes, isLoading, error } = useJovenes();
  const [busqueda, setBusqueda] = useState('');

  const texto = normalizar(busqueda.trim());
  const coincide = (nombre: string, valor: string) => valor === value || normalizar(nombre).includes(texto);
  const conCuenta = new Set((cuentas ?? []).map((c) => c.joven_id));
  const opcionesCuenta = (cuentas ?? []).filter((c) => coincide(c.nombre_completo || c.email, `u:${c.id}`));
  const opcionesJoven = (jovenes ?? []).filter((j) => !conCuenta.has(j.id) && coincide(j.nombre_completo, `j:${j.id}`));

  return (
    <div className="space-y-2">
      <Input type="search" aria-label="Buscar líder" placeholder="Buscar por nombre" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="h-12 rounded-xl text-base md:text-base bg-slate-50" />
      <select id={id} aria-label="Líder" value={value} onChange={(e) => onChange(e.target.value)} disabled={!cuentas || isLoading} className="w-full h-12 rounded-xl border border-slate-300 bg-white px-3 text-base">
        <option value="">Sin líder por ahora</option>
        {opcionesCuenta.length > 0 && (
          <optgroup label="Con acceso a la app">
            {opcionesCuenta.map((c) => <option key={c.id} value={`u:${c.id}`}>{c.nombre_completo || c.email}</option>)}
          </optgroup>
        )}
        {opcionesJoven.length > 0 && (
          <optgroup label="Jóvenes registrados">
            {opcionesJoven.map((j) => <option key={j.id} value={`j:${j.id}`}>{j.nombre_completo}</option>)}
          </optgroup>
        )}
      </select>
      {(isError || error) && <p role="alert" className="text-sm text-rose-800">No se pudo cargar la lista de personas. Recarga la página.</p>}
    </div>
  );
}
