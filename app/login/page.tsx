'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import AuthShell, { avisoError, botonPrincipal, campoOscuro, enlaceOscuro } from '@/components/auth/AuthShell'
import CampoContrasena from '@/components/auth/CampoContrasena'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { useAuth } from '@/hooks/useAuth'
import { loginSchema, LoginFormType } from '@/utils/schemas'

function mensajeDeIngreso(error = '') {
  if (/invalid login credentials/i.test(error)) return 'El correo o la contraseña no son correctos.'
  if (/not confirmed/i.test(error)) return 'Falta confirmar tu correo. Busca el mensaje que te enviamos.'
  if (/rate limit|too many/i.test(error)) return 'Hiciste muchos intentos. Espera unos minutos y vuelve a probar.'
  if (/missing supabase/i.test(error)) return 'Esta dirección de la app no está conectada a la base de datos. Avísale a quien la administra.'
  return 'No se pudo iniciar sesión. Revisa tu conexión e intenta de nuevo.'
}

export default function LoginPage() {
  const router = useRouter()
  const { login, isAuthenticated } = useAuth()
  const form = useForm<LoginFormType>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })
  const { isSubmitting, errors } = form.formState

  // También cubre a quien ya tenía la sesión abierta
  useEffect(() => {
    if (isAuthenticated) router.replace('/dashboard')
  }, [isAuthenticated, router])

  const enviar = form.handleSubmit(async ({ email, password }) => {
    const resultado = await login(email, password)
    if (!resultado.success) form.setError('root', { message: mensajeDeIngreso(resultado.error) })
  })

  return (
    <AuthShell titulo="Iniciar sesión">
      <Form {...form}>
        <form onSubmit={enviar} noValidate className="space-y-5">
          <FormField control={form.control} name="email" render={({ field }) => (
            <FormItem>
              <FormLabel className="data-[error=true]:text-white">Correo</FormLabel>
              <FormControl><Input {...field} type="email" autoComplete="username" autoCapitalize="none" className={campoOscuro} /></FormControl>
              <FormMessage className="text-rose-300" />
            </FormItem>
          )} />
          <FormField control={form.control} name="password" render={({ field }) => (
            <FormItem>
              <FormLabel className="data-[error=true]:text-white">Contraseña</FormLabel>
              <FormControl><CampoContrasena {...field} autoComplete="current-password" className={campoOscuro} /></FormControl>
              <FormMessage className="text-rose-300" />
            </FormItem>
          )} />
          {errors.root && <p role="alert" className={avisoError}>{errors.root.message}</p>}
          <Button type="submit" disabled={isSubmitting} className={botonPrincipal}>{isSubmitting ? 'Entrando…' : 'Entrar'}</Button>
        </form>
      </Form>
      <div className="mt-3 text-center">
        <Link href="/recuperar-contrasena" className={enlaceOscuro}>Olvidé mi contraseña</Link>
      </div>
      <p className="mt-3 pt-4 border-t border-white/10 text-center text-slate-300">
        ¿Eres joven y quieres registrarte?{' '}
        <Link href="/registro" className={enlaceOscuro}>Llena el registro</Link>
      </p>
    </AuthShell>
  )
}
