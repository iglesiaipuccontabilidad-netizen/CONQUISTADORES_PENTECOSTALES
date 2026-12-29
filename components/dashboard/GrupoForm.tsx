'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import SelectorLider, { camposLider, valorLider } from '@/components/dashboard/SelectorLider';
import type { DatosGrupo } from '@/hooks/useGrupos';
import { useUnaVez } from '@/hooks/useUnaVez';
import { mensajeDeError } from '@/utils/errores';
import type { Grupo } from '@/types/index';

const schema = z.object({
  nombre: z.string().trim().min(3, 'Escribe al menos 3 letras').max(100, 'El nombre es demasiado largo'),
  descripcion: z.string().trim().max(500, 'La descripción es demasiado larga'),
  lider: z.string(),
});

const etiqueta = 'text-sm font-semibold text-slate-800';

export default function GrupoForm({ grupo, esAdmin, textoGuardar, onGuardar, onCancelar }: {
  grupo?: Grupo;
  /** Solo el administrador puede elegir o cambiar el líder. */
  esAdmin: boolean;
  textoGuardar: string;
  onGuardar: (datos: DatosGrupo) => Promise<void>;
  onCancelar: () => void;
}) {
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { nombre: grupo?.nombre ?? '', descripcion: grupo?.descripcion ?? '', lider: valorLider(grupo) },
  });
  const { isSubmitting, errors } = form.formState;

  const unaVez = useUnaVez();
  const [buscando, setBuscando] = useState(false);
  const enviar = form.handleSubmit(({ lider, ...datos }) => unaVez(async () => {
    // Escribir un nombre no lo elige: se avisa en vez de guardar otra cosa
    if (esAdmin && buscando) {
      form.setError('lider', { message: 'Toca un nombre de la lista para elegirlo' });
      return;
    }
    try {
      await onGuardar(esAdmin ? { ...datos, ...camposLider(lider) } : datos);
    } catch (error) {
      form.setError('root', { message: mensajeDeError(error, 'No se pudo guardar. Revisa tu conexión e intenta de nuevo.') });
    }
  }));

  return (
    <Form {...form}>
      <form onSubmit={enviar} noValidate className="max-w-2xl mx-auto space-y-4 pb-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-6 space-y-5">
          <FormField control={form.control} name="nombre" render={({ field }) => (
            <FormItem>
              <FormLabel className={etiqueta}>Nombre del grupo</FormLabel>
              <FormControl><Input {...field} autoComplete="off" className="h-12 rounded-xl text-base md:text-base" /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
          {esAdmin && (
            <FormField control={form.control} name="lider" render={({ field }) => (
              <FormItem>
                <FormLabel className={etiqueta}>Líder</FormLabel>
                <SelectorLider
                  value={field.value}
                  onChange={(valor) => { field.onChange(valor); form.clearErrors('lider'); }}
                  onPendiente={(pendiente) => { setBuscando(pendiente); if (!pendiente) form.clearErrors('lider'); }}
                />
                <FormMessage />
              </FormItem>
            )} />
          )}
          <FormField control={form.control} name="descripcion" render={({ field }) => (
            <FormItem>
              <FormLabel className={etiqueta}>Descripción <span className="font-normal text-slate-600">(opcional)</span></FormLabel>
              <FormControl><Textarea {...field} rows={4} className="rounded-xl text-base md:text-base min-h-28" /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
        </div>

        {errors.root && <p role="alert" className="text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">{errors.root.message}</p>}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <Button type="button" variant="outline" onClick={onCancelar} disabled={isSubmitting} className="h-12 px-6 rounded-xl text-base font-semibold">Cancelar</Button>
          <Button type="submit" disabled={isSubmitting} className="h-12 px-8 rounded-xl text-base font-semibold bg-blue-600 hover:bg-blue-700">{isSubmitting ? 'Guardando…' : textoGuardar}</Button>
        </div>
      </form>
    </Form>
  );
}
