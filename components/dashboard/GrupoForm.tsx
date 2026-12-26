'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { DatosGrupo } from '@/hooks/useGrupos';
import { useLideres } from '@/hooks/useLideres';
import { useUnaVez } from '@/hooks/useUnaVez';
import { mensajeDeError } from '@/utils/errores';
import type { Grupo } from '@/types/index';

const schema = (pideLider: boolean) => z.object({
  nombre: z.string().trim().min(3, 'Escribe al menos 3 letras').max(100, 'El nombre es demasiado largo'),
  descripcion: z.string().trim().max(500, 'La descripción es demasiado larga'),
  lider_id: z.string().refine((v) => !pideLider || !!v, 'Elige quién lidera el grupo'),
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
  const { data: lideres, isError } = useLideres(esAdmin);
  const form = useForm<z.infer<ReturnType<typeof schema>>>({
    resolver: zodResolver(schema(esAdmin)),
    mode: 'onTouched',
    defaultValues: { nombre: grupo?.nombre ?? '', descripcion: grupo?.descripcion ?? '', lider_id: grupo?.lider_id ?? '' },
  });
  const { isSubmitting, errors } = form.formState;

  const unaVez = useUnaVez();
  const enviar = form.handleSubmit(({ lider_id, ...datos }) => unaVez(async () => {
    try {
      await onGuardar(esAdmin ? { ...datos, lider_id } : datos);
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
            <FormField control={form.control} name="lider_id" render={({ field }) => (
              <FormItem>
                <FormLabel className={etiqueta}>Líder</FormLabel>
                <Select value={field.value} onValueChange={field.onChange} disabled={!lideres}>
                  <FormControl><SelectTrigger className="w-full h-12! rounded-xl text-base"><SelectValue placeholder="Elige un líder" /></SelectTrigger></FormControl>
                  <SelectContent className="max-h-72">
                    {(lideres ?? []).map((l) => <SelectItem key={l.id} value={l.id} className="min-h-11 text-base">{l.nombre_completo || l.email}</SelectItem>)}
                  </SelectContent>
                </Select>
                {isError && <FormDescription>No se pudo cargar la lista de líderes. Recarga la página.</FormDescription>}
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
