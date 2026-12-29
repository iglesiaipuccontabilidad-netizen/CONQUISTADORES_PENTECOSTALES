'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '../utils/api-client'
import { Grupo, ApiResponse } from '../types/index'
import { useAuth } from './useAuth'

export type DatosGrupo = Partial<Pick<Grupo, 'nombre' | 'descripcion' | 'lider_id' | 'lider_joven_id' | 'estado'>>

export const useGrupos = () => {
  const queryClient = useQueryClient()
  const { session, loading } = useAuth()

  // GET /grupos - Listar los grupos activos
  const { data: grupos, isPending: isLoading, error, refetch } = useQuery<Grupo[]>({
    queryKey: ['grupos'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Grupo[]>>('/grupos')
      return response.data?.data || []
    },
    enabled: !!session && !loading,
  })

  const refrescar = () => queryClient.invalidateQueries({ queryKey: ['grupos'] })

  // POST /grupos - Crear nuevo grupo
  const createGrupo = useMutation({
    mutationFn: (data: DatosGrupo) => apiClient.post<ApiResponse<Grupo>>('/grupos', data),
    onSuccess: refrescar,
  })

  // PUT /grupos/:id - Actualizar grupo
  const updateGrupo = useMutation({
    mutationFn: ({ id, data }: { id: string; data: DatosGrupo }) =>
      apiClient.put<ApiResponse<Grupo>>(`/grupos/${id}`, data),
    onSuccess: refrescar,
  })

  // DELETE /grupos/:id - Eliminar grupo
  const deleteGrupo = useMutation({
    mutationFn: (id: string) => apiClient.delete<ApiResponse<null>>(`/grupos/${id}`),
    onSuccess: refrescar,
  })

  return { grupos, isLoading, error, refetch, createGrupo, updateGrupo, deleteGrupo }
}

// GET /grupos/:id - Detalle de un grupo
export const useGrupo = (id: string) => {
  const { session, loading } = useAuth()
  return useQuery<Grupo | null>({
    queryKey: ['grupos', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Grupo>>(`/grupos/${id}`)
      return response.data?.data ?? null
    },
    enabled: !!id && !!session && !loading,
  })
}
