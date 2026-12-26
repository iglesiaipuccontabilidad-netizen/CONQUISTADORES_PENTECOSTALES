'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import AuthShell, { avisoError, botonPrincipal, campoOscuro, enlaceOscuro } from '@/components/auth/AuthShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { supabase } from '@/lib/supabase'

const schema = z.object({ email: z.string().email('Escribe un correo válido, por ejemplo nombre@correo.com') })

export default function RecuperarContrasenaPage() {
  const [enviadoA, setEnviadoA] = useState('')
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { email: '' } })
  const { isSubmitting, errors } = form.formState

  const enviar = form.handleSubmit(async ({ email }) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/nueva-contrasena`,
      })
      if (error) throw error
      setEnviadoA(email)
    } catch (error) {
      const muchos = (error as { status?: number }).status === 429
      form.setError('root', { message: muchos ? 'Ya pediste un enlace hace poco. Espera unos minutos.' : 'No se pudo enviar el correo. Intenta de nuevo.' })
    }
  })

  if (enviadoA) {
    return (
      <AuthShell titulo="Revisa tu correo">
        <p className="text-slate-200 leading-relaxed">
          Si <strong className="text-white break-words">{enviadoA}</strong> tiene una cuenta, recibirá un enlace para crear una contraseña nueva. Mira también en correo no deseado.
        </p>
        <Button asChild className={`mt-6 ${botonPrincipal}`}><Link href="/login">Volver a iniciar sesión</Link></Button>
        <div className="mt-2 text-center"><button type="button" onClick={() => setEnviadoA('')} className={enlaceOscuro}>Usar otro correo</button></div>
      </AuthShell>
    )
  }

  return (
    <AuthShell titulo="Recuperar contraseña" texto="Te enviamos un enlace para crear una nueva.">
      <Form {...form}>
        <form onSubmit={enviar} noValidate className="space-y-5">
          <FormField control={form.control} name="email" render={({ field }) => (
            <FormItem>
              <FormLabel className="data-[error=true]:text-white">Correo</FormLabel>
              <FormControl><Input {...field} type="email" autoComplete="username" autoCapitalize="none" className={campoOscuro} /></FormControl>
              <FormMessage className="text-rose-300" />
            </FormItem>
          )} />
          {errors.root && <p role="alert" className={avisoError}>{errors.root.message}</p>}
          <Button type="submit" disabled={isSubmitting} className={botonPrincipal}>{isSubmitting ? 'Enviando…' : 'Enviar enlace'}</Button>
        </form>
      </Form>
      <div className="mt-3 text-center"><Link href="/login" className={enlaceOscuro}>Volver a iniciar sesión</Link></div>
    </AuthShell>
  )
}
