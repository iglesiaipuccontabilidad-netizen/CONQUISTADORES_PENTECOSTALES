'use client';

import { useState } from 'react';
import BuscadorPersona from '@/components/dashboard/BuscadorPersona';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useGrupos } from '@/hooks/useGrupos';
import { useJovenes } from '@/hooks/useJovenes';
import type { CambiosUsuario, Usuario } from '@/hooks/useUsuarios';
import { etiquetaRol, rolesQuePuedeDar, type Cuenta } from '@/lib/usuarios';
import { mensajeDeError } from '@/utils/errores';

const etiqueta = 'block text-sm font-semibold text-slate-800 mb-1';
const campo = 'w-full h-12 rounded-xl text-base md:text-base';
const lista = `${campo} border border-slate-300 bg-white px-3`;
const boton = 'h-12 px-5 rounded-xl text-base font-semibold';

/** Crear una cuenta (sin `usuario`) o editarla. */
export default function UsuarioDialog({ usuario, jovenInicial, usuarios, actor, onCrear, onGuardar, onNuevaContrasena, onClose }: {
  usuario?: Usuario;
  /** Joven para el que se crea la cuenta */
  jovenInicial?: string | null;
  usuarios: Usuario[];
  actor: Cuenta;
  onCrear: (datos: { nombre: string; email: string; rol: string; joven_id?: string }) => Promise<void>;
  onGuardar: (cambios: CambiosUsuario) => Promise<void>;
  onNuevaContrasena: () => Promise<void>;
  onClose: () => void;
}) {
  const { grupos } = useGrupos();
  const roles = rolesQuePuedeDar(actor);
  const propia = usuario?.id === actor.id;
  const { jovenes, isLoading: cargandoJovenes } = useJovenes();
  const sinCuenta = (jovenes ?? []).filter((j) => !usuarios.some((u) => u.joven_id === j.id));
  const [jovenId, setJovenId] = useState(jovenInicial ?? '');
  const [escrito, setNombre] = useState<string | null>(usuario?.nombre_completo ?? null);
  // Mientras no se escriba otro nombre, se usa el del joven elegido
  const nombre = escrito ?? jovenes?.find((j) => j.id === jovenId)?.nombre_completo ?? '';
  const [confirmarClave, setConfirmarClave] = useState(false);
  const [email, setEmail] = useState('');
  const [rol, setRol] = useState(usuario?.rol ?? 'lider');
  const [activa, setActiva] = useState(usuario ? usuario.estado === 'activo' : true);
  const [asignar, setAsignar] = useState<string[]>([]);
  const [traspasos, setTraspasos] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const puedeLiderar = activa && (rol === 'admin' || rol === 'lider');
  const liderados = usuario?.grupos ?? [];
  const otros = (grupos ?? []).filter((g) => !liderados.some((l) => l.id === g.id));
  const relevos = usuarios.filter((u) => u.id !== usuario?.id && u.estado === 'activo' && (u.rol === 'admin' || u.rol === 'lider'));
  const faltaRelevo = !puedeLiderar && liderados.some((g) => !traspasos[g.id]);

  const hacer = async (accion: () => Promise<void>) => {
    setOcupado(true);
    setError('');
    try {
      await accion();
    } catch (e) {
      setError(mensajeDeError(e, 'No se pudo guardar. Revisa tu conexión e intenta de nuevo.'));
      setOcupado(false);
    }
  };

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    hacer(() => usuario
      ? onGuardar({
          nombre,
          ...(propia ? {} : { rol, estado: activa ? 'activo' : 'inactivo' }),
          grupos: puedeLiderar ? asignar : [],
          traspasos: Object.fromEntries(Object.entries(traspasos).filter(([, lider]) => lider)),
        })
      : onCrear({ nombre, email, rol, ...(sinCuenta.some((j) => j.id === jovenId) && { joven_id: jovenId }) }));
  };

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !ocupado && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl p-4 md:p-6">
        <DialogHeader className="text-left pr-8">
          <DialogTitle className="text-xl">{usuario ? `Editar a ${usuario.nombre_completo}` : 'Crear usuario'}</DialogTitle>
          <DialogDescription className="text-base text-slate-600">{usuario ? usuario.email : 'Recibirá una contraseña temporal.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="space-y-4">
          {!usuario && (
            <div>
              <p className={etiqueta}>Joven registrado <span className="font-normal text-slate-600">(opcional)</span></p>
              <BuscadorPersona
                etiqueta="Buscar joven registrado"
                quien="joven"
                personas={sinCuenta.map((j) => ({ valor: j.id, nombre: j.nombre_completo, detalle: 'Joven registrado' }))}
                value={jovenId}
                onChange={(valor) => { setJovenId(valor); setNombre(null); }}
                cargando={cargandoJovenes}
              />
            </div>
          )}
          <div>
            <label htmlFor="u-nombre" className={etiqueta}>Nombre</label>
            <Input id="u-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={3} maxLength={100} autoComplete="off" className={campo} />
          </div>
          {!usuario && (
            <div>
              <label htmlFor="u-correo" className={etiqueta}>Correo</label>
              <Input id="u-correo" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="off" autoCapitalize="none" className={campo} />
            </div>
          )}
          {!propia && (
            <div>
              <label htmlFor="u-rol" className={etiqueta}>Rol</label>
              <select id="u-rol" value={rol} onChange={(e) => setRol(e.target.value)} className={lista}>
                {roles.filter((r) => usuario || r !== 'usuario').map((r) => <option key={r} value={r}>{etiquetaRol(r)}</option>)}
              </select>
            </div>
          )}
          {usuario && !propia && (
            <label className="flex items-center gap-3 min-h-12 font-semibold">
              <input type="checkbox" checked={activa} onChange={(e) => setActiva(e.target.checked)} className="h-5 w-5 accent-blue-600" />
              Cuenta activa
            </label>
          )}

          {usuario && liderados.length > 0 && (
            <fieldset className="space-y-3">
              <legend className={etiqueta}>Grupos que lidera</legend>
              {liderados.map((g) => (
                <div key={g.id}>
                  <label htmlFor={`relevo-${g.id}`} className="block text-slate-700 mb-1">{g.nombre}</label>
                  <select id={`relevo-${g.id}`} value={traspasos[g.id] ?? ''} onChange={(e) => setTraspasos((t) => ({ ...t, [g.id]: e.target.value }))} className={lista}>
                    <option value="">{puedeLiderar ? 'Sigue liderando' : 'Elige el nuevo líder'}</option>
                    {relevos.map((u) => <option key={u.id} value={u.id}>Pasa a {u.nombre_completo}</option>)}
                  </select>
                </div>
              ))}
            </fieldset>
          )}
          {usuario && puedeLiderar && otros.length > 0 && (
            <fieldset>
              <legend className={etiqueta}>Ponerlo a liderar</legend>
              {otros.map((g) => (
                <label key={g.id} className="flex items-center gap-3 min-h-11">
                  <input type="checkbox" className="h-5 w-5 accent-blue-600" checked={asignar.includes(g.id)}
                    onChange={() => setAsignar((a) => (a.includes(g.id) ? a.filter((x) => x !== g.id) : [...a, g.id]))} />
                  <span>{g.nombre} <span className="text-slate-500">(hoy: {g.lider?.nombre_completo ?? 'sin líder'})</span></span>
                </label>
              ))}
            </fieldset>
          )}

          {confirmarClave && <p role="status" className="text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">La contraseña actual dejará de funcionar.</p>}
          {error && <p role="alert" className="text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">{error}</p>}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
            {usuario && !propia && (
              <Button type="button" variant="outline" disabled={ocupado} onClick={() => (confirmarClave ? hacer(onNuevaContrasena) : setConfirmarClave(true))} className={`${boton} sm:mr-auto`}>{confirmarClave ? 'Sí, cambiarla' : 'Nueva contraseña'}</Button>
            )}
            <Button type="button" variant="outline" onClick={onClose} disabled={ocupado} className={boton}>Cancelar</Button>
            <Button type="submit" disabled={ocupado || faltaRelevo} className={`${boton} bg-blue-600 hover:bg-blue-700`}>
              {ocupado ? 'Guardando…' : usuario ? 'Guardar' : 'Crear'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
