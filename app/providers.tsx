'use client'

import { ReactNode, useEffect, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { estadoDeError } from '@/utils/errores'

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5, // 5 minutes
            gcTime: 1000 * 60 * 10, // 10 minutes (formerly cacheTime)
            // Sin internet: fallar y avisar, en vez de quedar en espera
            networkMode: 'always',
            // Un 4xx no cambia por insistir
            retry: (intentos, error) => intentos < 2 && !(estadoDeError(error) >= 400 && estadoDeError(error) < 500),
          },
          mutations: { networkMode: 'always' },
        },
      })
  )

  // Al cerrar sesión se borran los datos: el siguiente usuario del celular no debe verlos
  useEffect(() => {
    try {
      const { data } = supabase.auth.onAuthStateChange((evento) => {
        if (evento === 'SIGNED_OUT') queryClient.clear()
      })
      return () => data.subscription.unsubscribe()
    } catch {
      // Sin configuración de Supabase: el ingreso muestra el aviso
    }
  }, [queryClient])

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  )
}
