import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const VALID_ROLES = ['admin', 'lider', 'usuario']

function json(data: unknown, status: number) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  )

  // Solo un administrador activo y autenticado puede crear usuarios.
  // La clave anon es pública, así que no basta con que la petición
  // traiga un JWT válido: hay que verificar que sea de un usuario admin.
  const token = req.headers.get('Authorization')?.split('Bearer ')[1]
  if (!token) {
    return json({ error: 'Autenticación requerida' }, 401)
  }

  const { data: { user: caller }, error: authError } = await supabaseAdmin.auth.getUser(token)
  if (authError || !caller) {
    return json({ error: 'Token inválido' }, 401)
  }

  const { data: callerProfile } = await supabaseAdmin
    .from('users')
    .select('rol, estado')
    .eq('id', caller.id)
    .single()

  if (callerProfile?.rol !== 'admin' || callerProfile?.estado !== 'activo') {
    return json({ error: 'Solo los administradores pueden crear usuarios' }, 403)
  }

  const { email, password, nombre_completo, rol } = await req.json()

  if (!email || !password) {
    return json({ error: 'Email y contraseña son obligatorios' }, 400)
  }

  const userRol = rol || 'usuario'
  if (!VALID_ROLES.includes(userRol)) {
    return json({ error: `Rol inválido. Debe ser uno de: ${VALID_ROLES.join(', ')}` }, 400)
  }

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true
  })

  if (error) {
    return json({ error: error.message }, 400)
  }

  const userId = data.user.id

  // Insert into users table
  const { error: insertError } = await supabaseAdmin
    .from('users')
    .insert({
      id: userId,
      email,
      nombre_completo: nombre_completo || email.split('@')[0],
      estado: 'activo',
      rol: userRol
    })

  if (insertError) {
    return json({ error: insertError.message }, 400)
  }

  return json({ success: true, userId }, 200)
})
