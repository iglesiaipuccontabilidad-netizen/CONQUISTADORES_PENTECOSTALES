'use client'

import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useAuth } from './useAuth'

export function useLogout() {
  const router = useRouter()
  const { logout } = useAuth()

  return async () => {
    try {
      await logout()
      toast.success('Sesión cerrada')
      router.push('/')
    } catch {
      toast.error('No se pudo cerrar la sesión. Intenta de nuevo.')
    }
  }
}
