import { NextRequest, NextResponse } from 'next/server'
import { errorInterno, esUuid, exigirUsuario, leerObjeto, responderError, type ClienteServidor } from '@/lib/api-servidor'
import { insertarJoven, motivoRepetido, registrarActividad } from '@/lib/jovenes-nuevos'
import { calcularEdad } from '@/utils/fechas'

type Contexto = { params: Promise<{ id: string }> }

/** Pasa los datos aprobados a la lista de jóvenes. Devuelve el motivo si no se puede. */
async function aplicar(supabase: ClienteServidor, actorId: string, jovenId: string | null, datos: Record<string, unknown>) {
  if (!jovenId) {
    // El celular puede ser de un familiar: el administrador ya vio el aviso
    const repetido = await motivoRepetido(supabase, datos, { permitirCelular: true })
    if (repetido) return repetido
    await insertarJoven(supabase, datos, null, actorId)
    return null
  }
  // La dirección solo se cambia si la enviaron: el formulario público no la pide
  const { direccion, ...resto } = datos
  const { data, error } = await supabase
    .from('jovenes')
    .update({ ...resto, ...(direccion ? { direccion } : {}), edad: calcularEdad(datos.fecha_nacimiento as string), consentimiento_datos_personales: true })
    .eq('id', jovenId).eq('estado', 'activo').select('id, nombre_completo')
  if (error) throw error
  if (!data.length) return 'Ese joven ya no está en la lista. Rechaza este envío.'
  await registrarActividad(supabase, actorId, 'UPDATE', jovenId, `Datos actualizados: ${data[0].nombre_completo}`)
  return null
}

// POST /api/solicitudes/[id] - { accion, joven_id?: a quién corresponde (null = otra persona), conservar_nombre? }
export async function POST(request: NextRequest, { params }: Contexto) {
  try {
    const { id } = await params
    const acceso = await exigirUsuario(request)
    if (acceso.respuesta) return acceso.respuesta
    const { supabase, usuario } = acceso
    if (usuario.rol !== 'admin') return responderError('Solo un administrador puede confirmar datos', 403)
    const cuerpo = await leerObjeto(request)
    const accion = cuerpo?.accion
    if (accion !== 'aprobar' && accion !== 'rechazar') return responderError('Acción no válida', 400)
    if (!esUuid(id)) return responderError('Envío no encontrado', 404)
    // El administrador puede corregir a quién corresponde
    const elegido = cuerpo && 'joven_id' in cuerpo ? cuerpo.joven_id : undefined
    if (elegido !== undefined && elegido !== null && !esUuid(elegido)) return responderError('La persona elegida no es válida', 400)

    // Se marca primero: dos administradores a la vez no lo aplican dos veces
    const { data: tomadas, error } = await supabase
      .from('solicitudes')
      .update({ estado: accion === 'aprobar' ? 'aprobada' : 'rechazada', resuelta: new Date().toISOString(), resuelta_por: usuario.id })
      .eq('id', id).eq('estado', 'pendiente').select('joven_id, datos')
    if (error) throw error
    if (!tomadas.length) return responderError('Este envío ya fue revisado', 409)
    if (accion === 'rechazar') return NextResponse.json({ success: true })

    const devolver = () => supabase.from('solicitudes').update({ estado: 'pendiente', resuelta: null, resuelta_por: null }).eq('id', id)
    try {
      const jovenId = elegido === undefined ? tomadas[0].joven_id : (elegido as string | null)
      const datos = { ...tomadas[0].datos }
      if (jovenId && cuerpo?.conservar_nombre === true) delete datos.nombre_completo
      const motivo = await aplicar(supabase, usuario.id, jovenId, datos)
      if (motivo) {
        await devolver()
        return responderError(motivo, 400)
      }
    } catch (fallo) {
      await devolver()
      throw fallo
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    return errorInterno('POST /api/solicitudes/[id]', error, 'No se pudo confirmar')
  }
}
