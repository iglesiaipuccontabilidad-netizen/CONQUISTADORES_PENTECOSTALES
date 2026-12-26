'use client';

import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import EstadosSelector from './EstadosSelector';
import { useJovenes, type DatosJoven } from '@/hooks/useJovenes';
import { useUnaVez } from '@/hooks/useUnaVez';
import { mensajeDeError } from '@/utils/errores';
import { calcularEdad, fechaISO } from '@/utils/fechas';
import { jovenFormSchema, type JovenFormValues } from '@/utils/schemas';
import { normalizar } from '@/utils/texto';
import { validatorsColombia } from '@/utils/validators';
import type { Grupo, Joven } from '@/types/index';

const SIN_GRUPO = 'sin-grupo';
const campo = 'h-12 rounded-xl text-base md:text-base bg-white';
const etiqueta = 'text-sm font-semibold text-slate-800';
const tarjeta = 'bg-white border border-slate-200 rounded-2xl p-4 md:p-6 space-y-5';

export default function JovenForm({ joven, grupos, esAdmin, textoGuardar, onGuardar, onCancelar }: {
  /** Si viene, el formulario edita; si no, registra. */
  joven?: Joven;
  grupos: Grupo[];
  esAdmin: boolean;
  textoGuardar: string;
  onGuardar: (datos: DatosJoven) => Promise<void>;
  onCancelar: () => void;
}) {
  const { jovenes } = useJovenes();
  const fechaActual = joven?.fecha_nacimiento?.slice(0, 10);

  const form = useForm<JovenFormValues>({
    resolver: zodResolver(jovenFormSchema(fechaActual)),
    mode: 'onTouched',
    defaultValues: {
      nombre_completo: joven?.nombre_completo ?? '',
      fecha_nacimiento: fechaActual ?? '',
      celular: joven ? validatorsColombia.formatCelular(joven.celular ?? '') : '',
      direccion: joven?.direccion ?? '',
      // Un líder solo ve a los jóvenes de sus grupos: si no elige uno, lo perdería de vista
      grupo_id: joven?.grupo_id ?? (!joven && !esAdmin && grupos[0] ? grupos[0].id : SIN_GRUPO),
      bautizado: !!joven?.bautizado,
      sellado: !!joven?.sellado,
      servidor: !!joven?.servidor,
      simpatizante: !!joven?.simpatizante,
      consentimiento: !!joven,
    },
  });
  const { control, setValue, setError, handleSubmit, formState: { isSubmitting, errors } } = form;
  const [nombre, fecha, bautizado, sellado, servidor, simpatizante] = useWatch({
    control,
    name: ['nombre_completo', 'fecha_nacimiento', 'bautizado', 'sellado', 'servidor', 'simpatizante'],
  });

  const repetido = useMemo(() => {
    const buscado = normalizar(nombre).trim();
    if (buscado.length < 3) return null;
    return (jovenes ?? []).find((j) => j.id !== joven?.id && normalizar(j.nombre_completo).trim() === buscado) ?? null;
  }, [nombre, jovenes, joven?.id]);

  const opcionesGrupo = grupos.filter((g) => g.estado === 'activo');
  const permiteSinGrupo = esAdmin || opcionesGrupo.length === 0 || (!!joven && !joven.grupo_id);

  const unaVez = useUnaVez();
  const enviar = handleSubmit((valores) => unaVez(async () => {
    try {
      const { consentimiento, ...datos } = valores;
      if (!consentimiento) return;
      await onGuardar({
        ...datos,
        celular: validatorsColombia.formatCelular(datos.celular),
        direccion: datos.direccion || null,
        grupo_id: datos.grupo_id === SIN_GRUPO ? null : datos.grupo_id,
      });
    } catch (error) {
      const mensaje = mensajeDeError(error, 'No se pudo guardar. Revisa tu conexión e intenta de nuevo.');
      const destino = /celular/i.test(mensaje) ? 'celular' : /con el nombre/i.test(mensaje) ? 'nombre_completo' : 'root';
      setError(destino, { message: mensaje }, { shouldFocus: true });
    }
  }));

  return (
    <Form {...form}>
      <form onSubmit={enviar} noValidate className="max-w-3xl mx-auto space-y-4 pb-6">
        <section className={tarjeta} aria-labelledby="datos">
          <h2 id="datos" className="text-lg font-bold">Datos personales</h2>
          <FormField control={control} name="nombre_completo" render={({ field }) => (
            <FormItem>
              <FormLabel className={etiqueta}>Nombre completo</FormLabel>
              <FormControl><Input {...field} autoComplete="off" autoCapitalize="words" className={campo} /></FormControl>
              <FormMessage />
              {repetido && !errors.nombre_completo && (
                <p role="status" className="text-sm font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  Ya hay un joven registrado con ese nombre. Revisa que no sea la misma persona.
                </p>
              )}
            </FormItem>
          )} />

          <div className="grid gap-5 md:grid-cols-2 items-start">
            <FormField control={control} name="fecha_nacimiento" render={({ field }) => (
              <FormItem>
                <FormLabel className={etiqueta}>Fecha de nacimiento</FormLabel>
                <FormControl><Input {...field} type="date" max={fechaISO()} className={campo} /></FormControl>
                {fecha && !errors.fecha_nacimiento && <FormDescription>{calcularEdad(fecha)} años</FormDescription>}
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={control} name="celular" render={({ field }) => (
              <FormItem>
                <FormLabel className={etiqueta}>Celular</FormLabel>
                <FormControl><Input {...field} type="tel" inputMode="tel" autoComplete="off" placeholder="300 123 4567" className={campo} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
          </div>

          <FormField control={control} name="direccion" render={({ field }) => (
            <FormItem>
              <FormLabel className={etiqueta}>Dirección <span className="font-normal text-slate-600">(opcional)</span></FormLabel>
              <FormControl><Input {...field} autoComplete="off" className={campo} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
        </section>

        <section className={tarjeta} aria-labelledby="iglesia">
          <h2 id="iglesia" className="text-lg font-bold">En la iglesia</h2>
          <FormField control={control} name="grupo_id" render={({ field }) => (
            <FormItem>
              <FormLabel className={etiqueta}>Grupo</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl><SelectTrigger className="w-full h-12! rounded-xl text-base bg-white"><SelectValue placeholder="Elige un grupo" /></SelectTrigger></FormControl>
                <SelectContent className="max-h-72">
                  {permiteSinGrupo && <SelectItem value={SIN_GRUPO} className="min-h-11 text-base">Sin grupo por ahora</SelectItem>}
                  {opcionesGrupo.map((g) => <SelectItem key={g.id} value={g.id} className="min-h-11 text-base">{g.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
            </FormItem>
          )} />
          <fieldset>
            <legend className={etiqueta}>Estado espiritual</legend>
            <p className="text-sm text-slate-600 mt-1 mb-3">Puedes marcar varias.</p>
            <EstadosSelector
              valor={{ bautizado, sellado, servidor, simpatizante }}
              onChange={(key, marcado) => setValue(key, marcado, { shouldDirty: true })}
              disabled={isSubmitting}
            />
          </fieldset>
        </section>

        {!joven && (
          <FormField control={control} name="consentimiento" render={({ field }) => (
            <FormItem className="bg-white border border-slate-200 rounded-2xl p-4 md:p-6">
              <div className="flex items-start gap-3">
                <FormControl>
                  <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} onBlur={field.onBlur} className="size-6 mt-0.5 border-slate-400 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600" />
                </FormControl>
                <FormLabel className="block text-base font-normal leading-snug text-slate-800 cursor-pointer">
                  El joven autoriza el tratamiento de sus datos personales (Ley 1581 de 2012).
                </FormLabel>
              </div>
              <FormMessage />
            </FormItem>
          )} />
        )}

        {errors.root && <p role="alert" className="text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">{errors.root.message}</p>}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <Button type="button" variant="outline" onClick={onCancelar} disabled={isSubmitting} className="h-12 px-6 rounded-xl text-base font-semibold">Cancelar</Button>
          <Button type="submit" disabled={isSubmitting} className="h-12 px-8 rounded-xl text-base font-semibold bg-blue-600 hover:bg-blue-700">
            {isSubmitting ? 'Guardando…' : textoGuardar}
          </Button>
        </div>
      </form>
    </Form>
  );
}
