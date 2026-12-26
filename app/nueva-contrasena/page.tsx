'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import AuthShell, { avisoError, botonPrincipal, campoOscuro } from '@/components/auth/AuthShell'
import NuevaContrasenaForm from '@/components/auth/NuevaContrasenaForm'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'

/** Destino del enlace que llega por correo. Supabase abre la sesión con los datos del enlace. */
export default function NuevaContrasenaPage() {
  const router = useRouter()
  const { loading, isAuthenticated } = useAuth()

  if (loading) return <AuthShell titulo="Crear contraseña nueva"><p role="status" className="text-slate-300">Revisando el enlace…</p></AuthShell>

  if (!isAuthenticated) {
    return (
      <AuthShell titulo="El enlace ya no sirve" texto="Los enlaces vencen pronto y se usan una sola vez. Pide uno nuevo.">
        <Button asChild className={botonPrincipal}><Link href="/recuperar-contrasena">Pedir otro enlace</Link></Button>
      </AuthShell>
    )
  }

  return (
    <AuthShell titulo="Crear contraseña nueva">
      <NuevaContrasenaForm
        clases={{ campo: campoOscuro, boton: botonPrincipal, error: avisoError, mensaje: 'text-rose-300', ayuda: 'text-slate-300' }}
        onLista={() => { toast.success('Contraseña guardada'); router.replace('/dashboard') }}
      />
    </AuthShell>
  )
}
