'use client';

import { useRef, useState } from 'react';
import { Check, Search } from 'lucide-react';
import Inicial from '@/components/dashboard/Inicial';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { coincideNombre } from '@/utils/texto';

export interface Persona {
  valor: string;
  nombre: string;
  detalle: string;
}

const VISIBLES = 30;
const boton = 'h-11 px-4 rounded-xl text-base font-semibold';

/**
 * Elegir a una persona escribiendo su nombre: los resultados se ven debajo y se
 * tocan. Con alguien elegido muestra su nombre y permite cambiarlo o quitarlo.
 */
export default function BuscadorPersona({ etiqueta, quien, personas, value, onChange, onPendiente, cargando = false }: {
  /** Nombre accesible del campo de búsqueda */
  etiqueta: string;
  /** Qué se elige: "líder", "joven" */
  quien: string;
  personas: Persona[];
  value: string;
  onChange: (valor: string) => void;
  /** Hay texto escrito y todavía no se tocó ningún nombre */
  onPendiente?: (pendiente: boolean) => void;
  cargando?: boolean;
}) {
  const [cambiando, setCambiando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const caja = useRef<HTMLDivElement>(null);

  const escribir = (texto: string) => {
    setBusqueda(texto);
    onPendiente?.(texto.trim() !== '');
  };
  const cerrar = () => {
    escribir('');
    setCambiando(false);
  };
  const elegir = (valor: string) => {
    onChange(valor);
    cerrar();
  };
  // El teclado del celular tapa media pantalla: se sube el buscador para ver los resultados
  const subir = () => setTimeout(() => caja.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 250);

  const elegida = personas.find((p) => p.valor === value);
  const coinciden = personas.filter((p) => coincideNombre(p.nombre, busqueda));

  if (value && !cambiando) {
    return (
      <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 space-y-3">
        <div className="flex items-center gap-3">
          <Inicial nombre={elegida?.nombre} />
          <span className="min-w-0">
            <span className="block font-semibold leading-snug wrap-anywhere">{elegida?.nombre ?? (cargando ? 'Cargando…' : 'Persona no disponible')}</span>
            {elegida && <span className="block text-sm text-slate-600">{elegida.detalle}</span>}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setCambiando(true)} className={`${boton} bg-white`}>Cambiar {quien}</Button>
          <Button type="button" variant="outline" onClick={() => elegir('')} className={`${boton} bg-white text-rose-700 hover:text-rose-800`}>Quitar {quien}</Button>
        </div>
      </div>
    );
  }

  return (
    <div ref={caja} className="space-y-2 scroll-mt-2">
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" size={20} aria-hidden />
        <Input
          type="search"
          aria-label={etiqueta}
          placeholder="Escribe un nombre"
          autoComplete="off"
          enterKeyHint="search"
          value={busqueda}
          onChange={(e) => escribir(e.target.value)}
          onFocus={subir}
          onClick={subir}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault(); // Intro no debe guardar el formulario
            if (coinciden.length === 1) elegir(coinciden[0].valor);
          }}
          className="h-12 pl-11 rounded-xl text-base md:text-base bg-slate-50"
        />
      </div>
      {cargando ? (
        <p role="status" className="px-1 py-2 text-slate-600">Cargando personas…</p>
      ) : coinciden.length === 0 ? (
        <p role="status" className="px-1 py-2 text-slate-600">{busqueda ? 'No encontramos a nadie con ese nombre' : 'Todavía no hay personas para elegir'}</p>
      ) : (
        <ul aria-label="Personas" className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-white">
          {coinciden.slice(0, VISIBLES).map((p) => (
            <li key={p.valor}>
              <button type="button" onClick={() => elegir(p.valor)} className="w-full min-h-14 flex items-center gap-3 px-3 py-2 text-left hover:bg-blue-50 active:bg-blue-100">
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold leading-snug wrap-anywhere">{p.nombre}</span>
                  <span className="block text-sm text-slate-600">{p.detalle}</span>
                </span>
                {p.valor === value && <Check size={20} className="shrink-0 text-blue-700" aria-label="Elegida" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      {!cargando && coinciden.length > VISIBLES && (
        <p className="px-1 text-sm text-slate-600">Hay {coinciden.length - VISIBLES} más. Escribe el nombre para encontrarlos.</p>
      )}
      {value && (
        <Button type="button" variant="outline" onClick={cerrar} className={boton}>Cancelar cambio</Button>
      )}
    </div>
  );
}
