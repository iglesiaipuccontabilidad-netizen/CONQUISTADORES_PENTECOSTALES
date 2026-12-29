'use client';

import { useState } from 'react';
import { Check, X } from 'lucide-react';
import BuscadorPersona from '@/components/dashboard/BuscadorPersona';
import Inicial from '@/components/dashboard/Inicial';
import { ESTADOS } from '@/components/dashboard/estados';
import { Button } from '@/components/ui/button';
import type { DatosEnviados, Solicitud } from '@/hooks/useSolicitudes';
import { calcularEdad, formatearFecha } from '@/utils/fechas';
import { formatearCelular } from '@/utils/whatsapp';
import type { Joven } from '@/types/index';

const boton = 'h-12 px-5 rounded-xl text-base font-semibold';

/** Los datos como se leen en pantalla. */
function campos(d: DatosEnviados): [string, string][] {
  return [
    ['Nombre', d.nombre_completo],
    ['Nacimiento', `${formatearFecha(d.fecha_nacimiento, true)} (${calcularEdad(d.fecha_nacimiento)} años)`],
    ['Celular', formatearCelular(d.celular)],
    ['Estado', ESTADOS.filter((e) => d[e.key]).map((e) => e.label).join(', ') || 'Sin marcar'],
  ];
}

export type Decision = { joven_id?: string | null; conservar_nombre?: boolean };

/** Un envío por confirmar: el administrador ve qué cambia y a quién corresponde. */
export default function SolicitudTarjeta({ solicitud: s, jovenes, ocupado, bloqueado, onAprobar, onRechazar }: {
  solicitud: Solicitud;
  jovenes: Joven[];
  ocupado: boolean;
  bloqueado: boolean;
  onAprobar: (decision: Decision) => void;
  onRechazar: () => void;
}) {
  // undefined: lo que propuso la app. null: es alguien nuevo.
  const [elegido, setElegido] = useState<string | null | undefined>(undefined);
  const [conservar, setConservar] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const jovenId = elegido === undefined ? s.joven_id : elegido;
  const guardado = jovenId ? (jovenes.find((j) => j.id === jovenId) ?? (jovenId === s.joven_id ? s.actual : null)) : null;
  const antes = guardado ? campos(guardado) : null;
  const otroNombre = !!guardado && guardado.nombre_completo !== s.datos.nombre_completo;
  const elegir = (id: string | null) => { setElegido(id); setBuscando(false); setConservar(false); };

  return (
    <li className="bg-white border border-slate-200 rounded-2xl p-4 md:p-5">
      <div className="flex items-center gap-3">
        <Inicial nombre={s.nombre_completo} />
        <span className="min-w-0">
          <h2 className="text-lg font-bold leading-snug wrap-anywhere">{s.nombre_completo}</h2>
          <span className="block text-sm font-medium text-blue-800">{jovenId ? `Actualiza los datos de ${guardado?.nombre_completo ?? 'alguien que ya no está'}` : 'Registro nuevo'}</span>
        </span>
      </div>

      <dl className="mt-3 space-y-2">
        {campos(s.datos).map(([label, valor], i) => {
          const cambia = antes && antes[i][1] !== valor;
          return (
            <div key={label}>
              <dt className="text-sm text-slate-600">{label}</dt>
              <dd className={cambia ? 'font-semibold bg-amber-50 rounded-lg px-2 py-1 -mx-2' : 'font-medium'}>{cambia ? `${antes[i][1]} → ${valor}` : valor}</dd>
            </div>
          );
        })}
      </dl>

      {otroNombre && (
        <label className="mt-3 flex items-center gap-3 min-h-11">
          <input type="checkbox" checked={conservar} onChange={(e) => setConservar(e.target.checked)} className="h-5 w-5 accent-blue-600" />
          <span>Conservar el nombre que ya teníamos</span>
        </label>
      )}

      {s.mismo_celular && !jovenId && (
        <p className="mt-3 text-amber-950 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">Ese celular ya está a nombre de {s.mismo_celular}. Puede ser un familiar.</p>
      )}

      <div className="mt-3 space-y-2">
        {!jovenId && s.parecidos.length > 0 && !buscando && (
          <div className="border border-amber-200 bg-amber-50 rounded-xl p-3 space-y-2">
            <p className="font-semibold text-amber-950">¿Será alguien que ya tenemos?</p>
            {s.parecidos.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3">
                <span className="wrap-anywhere">{p.nombre_completo}</span>
                <Button type="button" variant="outline" onClick={() => elegir(p.id)} aria-label={`Es ${p.nombre_completo}`} className="h-11 shrink-0 rounded-xl bg-white font-semibold">Es esta persona</Button>
              </div>
            ))}
          </div>
        )}
        {buscando ? (
          <BuscadorPersona etiqueta="Buscar quién es" quien="persona" value="" onChange={(valor) => valor && elegir(valor)}
            personas={jovenes.map((j) => ({ valor: j.id, nombre: j.nombre_completo, detalle: `${calcularEdad(j.fecha_nacimiento)} años, ${formatearCelular(j.celular)}` }))} />
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setBuscando(true)} className="h-11 rounded-xl font-semibold">Buscar quién es</Button>
            {jovenId && <Button type="button" variant="outline" onClick={() => elegir(null)} className="h-11 rounded-xl font-semibold">Es otra persona</Button>}
          </div>
        )}
      </div>

      <div className="mt-4 flex gap-3">
        <Button
          onClick={() => onAprobar({ ...(elegido !== undefined && { joven_id: elegido }), ...(conservar && { conservar_nombre: true }) })}
          disabled={bloqueado}
          aria-label={`Aprobar a ${s.nombre_completo}`}
          className={`${boton} flex-1 bg-blue-600 hover:bg-blue-700`}
        >
          <Check aria-hidden /> {ocupado ? 'Guardando…' : 'Aprobar'}
        </Button>
        <Button variant="outline" onClick={onRechazar} disabled={bloqueado} aria-label={`Rechazar a ${s.nombre_completo}`} className={`${boton} text-rose-700 hover:text-rose-800`}><X aria-hidden /> Rechazar</Button>
      </div>
    </li>
  );
}
