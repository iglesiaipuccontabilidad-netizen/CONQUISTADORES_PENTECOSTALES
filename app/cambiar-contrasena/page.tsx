'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import AuthShell, { avisoError, botonPrincipal, campoOscuro, enlaceOscuro } from '@/components/auth/AuthShell'
import NuevaContrasenaForm from '@/components/auth/NuevaContrasenaForm'
import { useAuth } from '@/hooks/useAuth'
import { useLogout } from '@/hooks/useLogout'
import { supabase } from '@/lib/supabase'
import apiClient from '@/utils/api-client'
import { mensajeDeError } from '@/utils/errores'

/** Primer ingreso con contraseña temporal. */
export default function CambiarContrasenaPage() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { session, loading } = useAuth()
  const cerrarSesion = useLogout()

  useEffect(() => {
    if (!loading && !session) router.replace('/login')
  }, [loading, session, router])

  const guardar = async (password: string) => {
    try {
      await apiClient.post('/users/me/contrasena', { password })
    } catch (error) {
      return mensajeDeError(error, 'No se pudo cambiar la contraseña. Intenta de nuevo.')
    }
    // Sesión nueva: la anterior todavía dice que la contraseña es temporal
    await supabase.auth.signInWithPassword({ email: session!.user.email!, password })
    await queryClient.resetQueries({ queryKey: ['current-user'] })
    return null
  }

  if (loading || !session) return <AuthShell titulo="Crea tu contraseña"><p role="status" className="text-slate-300">Cargando…</p></AuthShell>

  return (
    <AuthShell titulo="Crea tu contraseña" texto="La que recibiste es temporal. Elige una que solo tú conozcas.">
      <NuevaContrasenaForm
        clases={{ campo: campoOscuro, boton: botonPrincipal, error: avisoError, mensaje: 'text-rose-300', ayuda: 'text-slate-300' }}
        guardar={guardar}
        onLista={() => { toast.success('Contraseña guardada'); router.replace('/dashboard') }}
      />
      <div className="mt-3 text-center"><button type="button" onClick={cerrarSesion} className={enlaceOscuro}>Cerrar sesión</button></div>
    </AuthShell>
  )
}
