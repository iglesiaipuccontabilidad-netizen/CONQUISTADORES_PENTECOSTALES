'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@/utils/api-client'
import { desuscribir, hayPush, suscribir, suscripcionActual } from './avisos-dispositivo'

export type EstadoAvisos = 'cargando' | 'no-disponible' | 'bloqueadas' | 'apagadas' | 'activas'

export function useNotificaciones(habilitado: boolean) {
  const queryClient = useQueryClient()
  const { data: estado = 'cargando' } = useQuery<EstadoAvisos>({
    queryKey: ['notificaciones'],
    enabled: habilitado,
    retry: false,
    queryFn: async () => {
      if (!hayPush()) return 'no-disponible'
      if (Notification.permission === 'denied') return 'bloqueadas'
      try {
        if (Notification.permission !== 'granted' || !(await suscripcionActual())) return 'apagadas'
        // Se vuelve a registrar: el dispositivo pudo quedar a nombre de otra cuenta
        await suscribir()
        return 'activas'
      } catch {
        return 'apagadas'
      }
    },
  })
  const refrescar = () => queryClient.invalidateQueries({ queryKey: ['notificaciones'] })

  const activar = useMutation({
    mutationFn: async () => {
      if ((await Notification.requestPermission()) !== 'granted') throw new Error('sin permiso')
      await suscribir()
    },
    onSettled: refrescar,
  })
  const desactivar = useMutation({ mutationFn: desuscribir, onSettled: refrescar })
  const probar = useMutation({
    mutationFn: async () => (await apiClient.post<{ enviados: number }>('/notificaciones/prueba')).data.enviados,
    onSettled: refrescar,
  })

  return { estado, activar, desactivar, probar }
}
