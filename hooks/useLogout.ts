'use client'

import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useAuth } from './useAuth'

export function useLogout() {
  const router = useRouter()
  const { logout } = useAuth()

  return async () => {
    const { success } = await logout()
    if (!success) {
      toast.error('No se pudo cerrar la sesión. Revisa tu conexión e intenta de nuevo.')
      return
    }
    toast.success('Sesión cerrada')
    router.push('/')
  }
}
