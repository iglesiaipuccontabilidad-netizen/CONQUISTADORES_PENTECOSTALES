'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import CampoContrasena from './CampoContrasena';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { supabase } from '@/lib/supabase';
import { nuevaContrasenaSchema, type NuevaContrasenaValues } from '@/utils/schemas';

function mensaje(error: { code?: string }) {
  switch (error.code) {
    case 'same_password': return 'Esa es tu contraseña actual. Escribe una distinta.';
    case 'weak_password': return 'Es muy fácil de adivinar. Hazla más larga o combina letras y números.';
    case 'reauthentication_needed':
    case 'session_not_found': return 'Por seguridad, cierra sesión, vuelve a entrar e intenta de nuevo.';
    default: return 'No se pudo cambiar la contraseña. Intenta de nuevo.';
  }
}

export default function NuevaContrasenaForm({ clases, onLista, guardar }: {
  clases: { campo: string; boton: string; error: string; mensaje?: string; ayuda?: string };
  onLista: () => void;
  /** Otra forma de guardarla. Devuelve el mensaje de error, o null. */
  guardar?: (password: string) => Promise<string | null>;
}) {
  const form = useForm<NuevaContrasenaValues>({ resolver: zodResolver(nuevaContrasenaSchema), defaultValues: { password: '', confirmar: '' } });
  const { isSubmitting, errors } = form.formState;

  const enviar = form.handleSubmit(async ({ password }) => {
    const fallo = guardar
      ? await guardar(password)
      : await supabase.auth.updateUser({ password }).then(({ error }) => (error ? mensaje(error) : null));
    if (fallo) return form.setError('root', { message: fallo });
    form.reset();
    onLista();
  });

  return (
    <Form {...form}>
      <form onSubmit={enviar} noValidate className="space-y-5">
        <FormField control={form.control} name="password" render={({ field }) => (
          <FormItem>
            <FormLabel className="data-[error=true]:text-current">Contraseña nueva</FormLabel>
            <FormControl><CampoContrasena {...field} autoComplete="new-password" className={clases.campo} /></FormControl>
            {!errors.password && <FormDescription className={clases.ayuda}>Mínimo 8 caracteres.</FormDescription>}
            <FormMessage className={clases.mensaje} />
          </FormItem>
        )} />
        <FormField control={form.control} name="confirmar" render={({ field }) => (
          <FormItem>
            <FormLabel className="data-[error=true]:text-current">Repite la contraseña</FormLabel>
            <FormControl><CampoContrasena {...field} autoComplete="new-password" className={clases.campo} /></FormControl>
            <FormMessage className={clases.mensaje} />
          </FormItem>
        )} />
        {errors.root && <p role="alert" className={clases.error}>{errors.root.message}</p>}
        <Button type="submit" disabled={isSubmitting} className={clases.boton}>{isSubmitting ? 'Guardando…' : 'Guardar contraseña'}</Button>
      </form>
    </Form>
  );
}
