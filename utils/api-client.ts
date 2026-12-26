import axios, { AxiosInstance, AxiosError } from 'axios'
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

// Handle errors
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error: AxiosError<ApiErrorResponse>) => {
    const status = error.response?.status;
    const method = error.config?.method?.toUpperCase();
    const url = error.config?.url;

    console.error(`❌ API Error [${status}] ${method} ${url}:`, {
      status,
      data: error.response?.data,
      message: error.message,
      token: currentToken ? '✓ Token present' : '✗ No token'
    });

    if (status === 401) {
      // A single request 401ing doesn't necessarily mean the whole session
      // is gone (e.g. a request fired before the token was ready yet, or a
      // route-specific issue) - verify against the real Supabase session
      // before forcing a full logout redirect, to avoid false-positive
      // logouts while navigating between dashboard pages.
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (!session) {
          setApiToken(null)
          if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
            window.location.href = '/login?redirected=true'
          }
        }
      })
    }
    return Promise.reject(error)
  }
)

export default apiClient
