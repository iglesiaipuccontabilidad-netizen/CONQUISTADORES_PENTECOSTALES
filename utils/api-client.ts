import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'

interface ApiErrorResponse {
  success: false
  error: string
  message?: string
}

// Store for the current token (will be set by useAuthInterceptor)
let currentToken: string | null = null

// Create axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || '/api',
  // Con mala señal es mejor avisar que quedarse cargando para siempre
  timeout: 25_000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add token to requests
apiClient.interceptors.request.use((config) => {
  // For public registration endpoint, use anon key instead of user JWT
  if (config.url?.includes('/joven/registro')) {
    config.headers.Authorization = `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`
    return config
  }

  // Use the token that was set by useAuthInterceptor hook
  if (currentToken) {
    config.headers.Authorization = `Bearer ${currentToken}`
  }
  return config
})

// Export function to set the token from useAuth hook
export const setApiToken = (token: string | null) => {
  currentToken = token
}

/** La sesión ya no sirve: se cierra en este dispositivo y el panel lleva a iniciar sesión. */
async function cerrarSesionVencida() {
  setApiToken(null)
  toast.error('Tu sesión venció. Inicia sesión de nuevo.', { id: 'sesion-vencida', duration: 10_000 })
  await supabase.auth.signOut({ scope: 'local' })
}

type Peticion = InternalAxiosRequestConfig & { reintentada?: boolean }

// Si el servidor rechaza la sesión, se renueva una vez y se repite la petición
apiClient.interceptors.response.use(undefined, async (error: AxiosError<ApiErrorResponse>) => {
  const peticion = error.config as Peticion | undefined
  if (error.response?.status !== 401 || !peticion || peticion.url?.includes('/joven/registro')) throw error

  if (!peticion.reintentada) {
    peticion.reintentada = true
    const { data, error: errorSesion } = await supabase.auth.refreshSession()
    if (data.session) {
      setApiToken(data.session.access_token)
      return apiClient(peticion)
    }
    // Sin internet no se sabe si la sesión venció: no se cierra
    if (isAuthRetryableFetchError(errorSesion)) throw error
  }
  await cerrarSesionVencida()
  throw error
})

export default apiClient
