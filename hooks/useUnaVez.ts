import { useCallback, useRef } from 'react'

/** Ejecuta una tarea a la vez: un segundo toque mientras guarda se ignora y no registra dos veces. */
export function useUnaVez() {
  const ocupado = useRef(false)
  return useCallback(async (tarea: () => Promise<void>) => {
    if (ocupado.current) return
    ocupado.current = true
    try {
      await tarea()
    } finally {
      ocupado.current = false
    }
  }, [])
}
