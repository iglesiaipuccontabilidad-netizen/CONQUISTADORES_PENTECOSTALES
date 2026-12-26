'use client'

import { useQuery } from '@tanstack/react-query'
import { useAuth } from './useAuth'
import apiClient from '../utils/api-client'

interface CurrentUser {
  id: string
  email: string
  nombre_completo: string
  telefono: string
  rol: 'admin' | 'lider' | 'usuario' | 'visitante'
  es_superadmin: boolean
  debe_cambiar_contrasena: boolean
  estado: 'activo' | 'inactivo' | 'suspendido'
  ultima_sesion: string | null
  created_at: string
  updated_at: string
}

export const useCurrentUser = () => {
  const { session, isAuthenticated } = useAuth()

  return useQuery<CurrentUser | null>({
    queryKey: ['current-user', session?.user?.id],
    queryFn: async () => {
      const respuesta = await apiClient.get<{ data?: CurrentUser }>('/users/me')
      return respuesta.data.data ?? null
    },
    enabled: !!session?.user?.id && isAuthenticated,
  })
}
