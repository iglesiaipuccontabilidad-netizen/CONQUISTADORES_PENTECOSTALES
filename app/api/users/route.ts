import { NextRequest, NextResponse } from 'next/server'
import { errorInterno, esUuid, exigirUsuario, leerObjeto, responderError } from '@/lib/api-servidor'
import { registrarCambioDeCuenta } from '@/lib/actividad'
import { generarContrasenaTemporal, rolesQuePuedeDar, validarAlta } from '@/lib/usuarios'

const CORREO_REPETIDO = 'Ya hay una cuenta con ese correo'

// GET /api/users - Cuentas activas que pueden liderar. Con ?todos=1, todas las cuentas. Solo admin.
export async function GET(request: NextRequest) {
  try {
    const acceso = await exigirUsuario(request)
    if (acceso.respuesta) return acceso.respuesta
    const { supabase, usuario } = acceso
    if (usuario.rol !== 'admin') return responderError('No tienes permisos para ver la lista de usuarios', 403)

    if (request.nextUrl.searchParams.get('todos') !== '1') {
      const { data, error } = await supabase
        .from('users')
        .select('id, nombre_completo, email, rol, joven_id')
        .in('rol', ['admin', 'lider'])
        .eq('estado', 'activo')
        .order('nombre_completo')
      if (error) return errorInterno('GET /api/users', error, 'Error al obtener usuarios')
      return NextResponse.json({ success: true, data, count: data.length })
    }

    const [usuarios, grupos] = await Promise.all([
      supabase.from('users').select('id, nombre_completo, email, rol, es_superadmin, estado, joven_id').order('nombre_completo'),
      supabase.from('grupos').select('id, nombre, lider_id').eq('estado', 'activo').order('nombre'),
    ])
    if (usuarios.error || grupos.error) return errorInterno('GET /api/users', usuarios.error ?? grupos.error, 'Error al obtener usuarios')
    const data = usuarios.data.map((u) => ({
      ...u,
      grupos: grupos.data.filter((g) => g.lider_id === u.id).map(({ id, nombre }) => ({ id, nombre })),
    }))
    return NextResponse.json({ success: true, data, count: data.length })
  } catch (error) {
    return errorInterno('GET /api/users', error)
  }
}

// POST /api/users - Crear una cuenta con contraseña temporal
export async function POST(request: NextRequest) {
  try {
    const acceso = await exigirUsuario(request)
    if (acceso.respuesta) return acceso.respuesta
    const { supabase, usuario } = acceso
    if (usuario.rol !== 'admin') return responderError('No tienes permisos para crear usuarios', 403)

    const cuerpo = await leerObjeto(request)
    if (!cuerpo) return responderError('Cuerpo de la petición inválido', 400)
    const validacion = validarAlta(cuerpo)
    if (validacion.error !== null) return responderError(validacion.error, 400)
    const { campos } = validacion
    if (!rolesQuePuedeDar(usuario).includes(campos.rol)) return responderError('No tienes permisos para dar ese rol', 403)

    const previa = await supabase.from('users').select('id').eq('email', campos.email).maybeSingle()
    if (previa.error) return errorInterno('POST /api/users', previa.error, 'Error al crear usuario')
    if (previa.data) return responderError(CORREO_REPETIDO, 400)

    // La cuenta puede ser para un joven ya registrado (por ejemplo, un líder de grupo)
    const jovenId = cuerpo.joven_id || null
    if (jovenId !== null) {
      if (!esUuid(jovenId)) return responderError('La persona elegida no está registrada', 400)
      const [joven, propia] = await Promise.all([
        supabase.from('jovenes').select('id').eq('id', jovenId).eq('estado', 'activo').maybeSingle(),
        supabase.from('users').select('id').eq('joven_id', jovenId).maybeSingle(),
      ])
      if (joven.error || propia.error) return errorInterno('POST /api/users', joven.error ?? propia.error, 'Error al crear usuario')
      if (!joven.data) return responderError('La persona elegida no está registrada', 400)
      if (propia.data) return responderError('Esa persona ya tiene una cuenta', 400)
    }

    const contrasena = generarContrasenaTemporal()
    const creada = await supabase.auth.admin.createUser({
      email: campos.email,
      password: contrasena,
      email_confirm: true,
      app_metadata: { debe_cambiar_contrasena: true },
    })
    if (creada.error) {
      if (creada.error.code === 'email_exists') return responderError(CORREO_REPETIDO, 400)
      return errorInterno('POST /api/users', creada.error, 'Error al crear usuario')
    }
    const id = creada.data.user.id

    // El disparador de la base ya creó la fila con rol "usuario"
    const { error } = await supabase.from('users').upsert({ id, ...campos, estado: 'activo', joven_id: jovenId })
    if (error) {
      await supabase.auth.admin.deleteUser(id)
      return errorInterno('POST /api/users', error, 'Error al crear usuario')
    }

    // Los grupos que esa persona ya lideraba pasan a su cuenta
    let aviso: string | undefined
    if (jovenId !== null) {
      const traspaso = await supabase.from('grupos').update({ lider_id: id, lider_joven_id: null }).eq('lider_joven_id', jovenId).eq('estado', 'activo')
      if (traspaso.error) {
        console.error('POST /api/users: no se pudieron pasar los grupos a la cuenta:', traspaso.error)
        aviso = 'La cuenta quedó creada, pero sus grupos no se le asignaron. Asígnalos desde Editar.'
      }
    }

    await registrarCambioDeCuenta(supabase, usuario.id, 'CREATE', id, { rol: campos.rol })
    return NextResponse.json({ success: true, data: { id }, contrasena_temporal: contrasena, aviso })
  } catch (error) {
    return errorInterno('POST /api/users', error)
  }
}
