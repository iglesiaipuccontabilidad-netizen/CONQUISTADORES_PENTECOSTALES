'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '../utils/api-client'
import { useAuth } from './useAuth'
import { useCurrentUser } from './useCurrentUser'

export type DatosEnviados = {
  nombre_completo: string
  fecha_nacimiento: string
  celular: string
  bautizado?: boolean
  sellado?: boolean
  servidor?: boolean
  simpatizante?: boolean
}

export interface Solicitud {
  id: string
  tipo: 'registro' | 'actualizacion'
  creada: string
  nombre_completo: string
  joven_id: string | null
  parecidos: { id: string; nombre_completo: string }[]
  datos: DatosEnviados
  actual: (DatosEnviados & { id: string }) | null
  mismo_celular: string | null
}

/** Envíos del enlace público por confirmar. Solo para administradores. */
export const useSolicitudes = () => {
  const queryClient = useQueryClient()
  const { session, loading } = useAuth()
  const { data: usuario } = useCurrentUser()
  const esAdmin = usuario?.rol === 'admin'

  const consulta = useQuery<Solicitud[]>({
    queryKey: ['solicitudes'],
    queryFn: async () => (await apiClient.get<{ data: Solicitud[] }>('/solicitudes')).data.data,
    enabled: esAdmin && !!session && !loading,
    // Los envíos llegan de otros celulares: se vuelve a mirar al entrar
    staleTime: 0,
  })

  const resolver = useMutation({
    mutationFn: ({ id, ...cuerpo }: { id: string; accion: 'aprobar' | 'rechazar'; joven_id?: string | null; conservar_nombre?: boolean }) =>
      apiClient.post(`/solicitudes/${id}`, cuerpo),
    // También si falla: otro administrador pudo revisarlo antes
    onSettled: () => {
      for (const clave of ['solicitudes', 'jovenes', 'grupos']) queryClient.invalidateQueries({ queryKey: [clave] })
    },
  })

  return { esAdmin, solicitudes: consulta.data, isLoading: consulta.isPending, error: consulta.error, refetch: consulta.refetch, resolver }
}
