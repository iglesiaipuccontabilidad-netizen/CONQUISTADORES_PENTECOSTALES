import { after, NextRequest, NextResponse } from 'next/server'
import { clienteUsuario, errorInterno, exigirUsuario, traerTodo, esUuid, leerObjeto, responderError } from '@/lib/api-servidor'
import { insertarJoven, motivoRepetido } from '@/lib/jovenes-nuevos'
import { avisarAdministradores } from '@/lib/push'
import { validarJoven } from '@/utils/validar-joven'

const COLUMNAS =
  'id, nombre_completo, fecha_nacimiento, celular, grupo_id, estado, bautizado, sellado, servidor, simpatizante, created_at'

// GET /api/jovenes - Jóvenes activos que el usuario puede ver (RLS decide cuáles)
export async function GET(request: NextRequest) {
  try {
    const acceso = await exigirUsuario(request)
    if (acceso.respuesta) return acceso.respuesta

    const cliente = clienteUsuario(acceso.token)
    const { data, error } = await traerTodo((desde, hasta) =>
      cliente.from('jovenes').select(COLUMNAS).eq('estado', 'activo').order('nombre_completo').order('id').range(desde, hasta)
    )
    if (error) return errorInterno('GET /api/jovenes', error, 'Error al obtener jóvenes')

    return NextResponse.json({ success: true, data, count: data.length })
  } catch (error) {
    return errorInterno('GET /api/jovenes', error)
  }
}

// POST /api/jovenes - Registrar desde el panel (admin o líder): entra directo
export async function POST(request: NextRequest) {
  try {
    const acceso = await exigirUsuario(request)
    if (acceso.respuesta) return acceso.respuesta
    const { supabase, usuario } = acceso
    if (usuario.rol !== 'admin' && usuario.rol !== 'lider') return responderError('No tienes permisos para registrar jóvenes', 403)

    const cuerpo = await leerObjeto(request)
    if (!cuerpo) return responderError('Cuerpo de la petición inválido', 400)
    if (!cuerpo.nombre_completo || !cuerpo.fecha_nacimiento || !cuerpo.celular) {
      return responderError('Campos obligatorios: nombre_completo, fecha_nacimiento, celular', 400)
    }
    const validacion = validarJoven(cuerpo)
    if (validacion.error !== null) return responderError(validacion.error, 400)
    if (cuerpo.consentimiento_datos_personales !== true) {
      return responderError('Se necesita la autorización de tratamiento de datos personales', 400)
    }

    const grupoId = cuerpo.grupo_id || null
    if (grupoId !== null) {
      if (!esUuid(grupoId)) return responderError('El grupo seleccionado no es válido', 400)
      const { data: grupo, error } = await supabase
        .from('grupos').select('id, lider_id').eq('id', grupoId).eq('estado', 'activo').maybeSingle()
      if (error) throw error
      if (!grupo) return responderError('El grupo seleccionado no existe', 400)
      if (usuario.rol === 'lider' && grupo.lider_id !== usuario.id) {
        return responderError('Solo puedes registrar jóvenes en un grupo que lideras', 403)
      }
    }

    const repetido = await motivoRepetido(supabase, validacion.campos)
    if (repetido) return responderError(repetido, 400)
    const id = await insertarJoven(supabase, validacion.campos, grupoId as string | null, usuario.id)
    if (usuario.rol === 'lider') {
      after(() => avisarAdministradores(supabase, {
        titulo: '🙌 Nuevo registro',
        cuerpo: `${validacion.campos.nombre_completo} fue registrado por un líder.`,
        url: `/dashboard/jovenes/${id}`,
      }).catch((e) => console.warn('No se avisó del registro:', e)))
    }
    return NextResponse.json({ success: true, data: { id } })
  } catch (error) {
    return errorInterno('POST /api/jovenes', error, 'No se pudo guardar el registro')
  }
}
