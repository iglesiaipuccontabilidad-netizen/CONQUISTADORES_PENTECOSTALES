'use client'

import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { desuscribir, hayPush } from './avisos-dispositivo'
import { useAuth } from './useAuth'

export function useLogout() {
  const router = useRouter()
  const { logout } = useAuth()

  return async () => {
    // Este dispositivo deja de recibir nombres de una cuenta que ya salió
    if (hayPush()) await Promise.race([desuscribir().catch(() => {}), new Promise((listo) => setTimeout(listo, 3000))])
    const { success } = await logout()
    if (!success) {
      toast.error('No se pudo cerrar la sesión. Revisa tu conexión e intenta de nuevo.')
      return
    }
    toast.success('Sesión cerrada')
    router.push('/')
  }
}
