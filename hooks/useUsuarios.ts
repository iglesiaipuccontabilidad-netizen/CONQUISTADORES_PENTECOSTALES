'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '../utils/api-client'
import { useAuth } from './useAuth'

export interface Usuario {
  id: string
  nombre_completo: string
  email: string
  rol: string
  es_superadmin: boolean
  estado: string
  joven_id?: string | null
  grupos: { id: string; nombre: string }[]
}

export interface CambiosUsuario {
  nombre?: string
  rol?: string
  estado?: 'activo' | 'inactivo'
  grupos?: string[]
  traspasos?: Record<string, string>
}

export const useUsuarios = (habilitado: boolean) => {
  const queryClient = useQueryClient()
  const { session, loading } = useAuth()

  const { data: usuarios, isPending: isLoading, error, refetch } = useQuery<Usuario[]>({
    queryKey: ['usuarios'],
    queryFn: async () => (await apiClient.get<{ data: Usuario[] }>('/users?todos=1')).data.data,
    enabled: habilitado && !!session && !loading,
  })

  const refrescar = () => {
    for (const clave of ['usuarios', 'grupos', 'lideres', 'current-user']) queryClient.invalidateQueries({ queryKey: [clave] })
  }

  const crear = useMutation({
    mutationFn: async (datos: { nombre: string; email: string; rol: string; joven_id?: string }) =>
      (await apiClient.post<{ contrasena_temporal: string }>('/users', datos)).data.contrasena_temporal,
    onSuccess: refrescar,
  })
  const actualizar = useMutation({
    mutationFn: ({ id, cambios }: { id: string; cambios: CambiosUsuario }) => apiClient.patch(`/users/${id}`, cambios),
    // También si falla: un error a mitad pudo dejar algún grupo ya cambiado
    onSettled: refrescar,
  })
  const nuevaContrasena = useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.post<{ contrasena_temporal: string }>(`/users/${id}`)).data.contrasena_temporal,
  })

  return { usuarios, isLoading, error, refetch, crear, actualizar, nuevaContrasena }
}
