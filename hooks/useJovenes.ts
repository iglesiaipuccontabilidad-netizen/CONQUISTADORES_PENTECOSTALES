'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '../utils/api-client'
import { Joven, ApiResponse } from '../types/index'
import { useAuth } from './useAuth'

/** Campos que se envían al registrar o editar un joven. */
export interface DatosJoven {
  nombre_completo: string
  fecha_nacimiento: string
  celular: string
  direccion: string | null
  grupo_id: string | null
  bautizado: boolean
  sellado: boolean
  servidor: boolean
  simpatizante: boolean
}

export const useJovenes = () => {
  const queryClient = useQueryClient()
  const { session, loading } = useAuth()

  // GET /jovenes - Listar todos los jóvenes
  const { data: jovenes, isPending: isLoading, error, refetch } = useQuery<Joven[]>({
    queryKey: ['jovenes'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Joven[]>>('/jovenes')
      return response.data?.data || []
    },
    enabled: !!session && !loading,
  })

  // Un cambio en un joven también cambia los integrantes de los grupos
  const refrescar = () => {
    queryClient.invalidateQueries({ queryKey: ['jovenes'] })
    queryClient.invalidateQueries({ queryKey: ['grupos'] })
  }

  // POST /api/joven/registro - Crear nuevo joven (registro público)
  const createJovenPublic = useMutation({
    mutationFn: (data: DatosJoven & { consentimiento_datos_personales: boolean }) =>
      apiClient.post<ApiResponse<Joven>>('/joven/registro', data),
    onSuccess: refrescar,
  })

  // PUT /jovenes/:id - Actualizar joven
  const updateJoven = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Joven> }) =>
      apiClient.put<ApiResponse<Joven>>(`/jovenes/${id}`, data),
    onSuccess: refrescar,
  })

  // DELETE /jovenes/:id - Eliminar joven
  const deleteJoven = useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<ApiResponse<void>>(`/jovenes/${id}`),
    onSuccess: refrescar,
  })

  // POST /grupos/:id/jovenes - Agregar varios a un grupo
  const agregarAGrupo = useMutation({
    mutationFn: async ({ grupoId, ids }: { grupoId: string; ids: string[] }) =>
      (await apiClient.post<{ agregados: string[]; rechazados: string[] }>(`/grupos/${grupoId}/jovenes`, { joven_ids: ids })).data,
    onSettled: () => {
      refrescar()
      queryClient.invalidateQueries({ queryKey: ['sin-grupo'] })
    },
  })

  return { jovenes, isLoading, error, refetch, createJovenPublic, updateJoven, deleteJoven, agregarAGrupo }
}

// GET /jovenes/sin-grupo - Solo id y nombre; el líder no ve el resto hasta agregarlos
export const useSinGrupo = (habilitado: boolean) => {
  const { session, loading } = useAuth()
  return useQuery<{ id: string; nombre_completo: string }[]>({
    queryKey: ['sin-grupo'],
    queryFn: async () => (await apiClient.get<{ data: { id: string; nombre_completo: string }[] }>('/jovenes/sin-grupo')).data.data,
    enabled: habilitado && !!session && !loading,
  })
}

// GET /jovenes/:id - Detalle de un joven
export const useJoven = (id: string) => {
  const { session, loading } = useAuth()
  return useQuery<Joven | null>({
    queryKey: ['jovenes', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Joven>>(`/jovenes/${id}`)
      return response.data?.data ?? null
    },
    enabled: !!id && !!session && !loading,
  })
}
