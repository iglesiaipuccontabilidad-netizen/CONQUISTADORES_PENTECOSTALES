import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { errorInterno, exigirUsuario, leerObjeto, responderError } from '@/lib/api-servidor'

// POST /api/users/me/contrasena - Reemplazar la contraseña temporal
export async function POST(request: NextRequest) {
  try {
    const acceso = await exigirUsuario(request, { permitirTemporal: true })
    if (acceso.respuesta) return acceso.respuesta
    const { supabase, usuario } = acceso
    if (!usuario.debeCambiarContrasena) return responderError('No tienes una contraseña temporal. Cámbiala en Ajustes.', 400)

    const cuerpo = await leerObjeto(request)
    const password = typeof cuerpo?.password === 'string' ? cuerpo.password : ''
    if (password.length < 8 || password.length > 72) return responderError('Usa entre 8 y 72 caracteres', 400)

    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const prueba = await anon.auth.signInWithPassword({ email: usuario.email, password })
    if (prueba.data.session) return responderError('Escribe una contraseña distinta a la temporal', 400)

    const { error } = await supabase.auth.admin.updateUserById(usuario.id, {
      password,
      app_metadata: { debe_cambiar_contrasena: false },
    })
    if (error) {
      if (error.code === 'weak_password') return responderError('Es muy fácil de adivinar. Hazla más larga o combina letras y números.', 400)
      return errorInterno('POST /api/users/me/contrasena', error, 'No se pudo cambiar la contraseña')
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    return errorInterno('POST /api/users/me/contrasena', error)
  }
}
