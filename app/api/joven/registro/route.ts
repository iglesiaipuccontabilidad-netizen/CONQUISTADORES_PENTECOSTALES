import { after, NextRequest, NextResponse } from 'next/server'
import { clienteServidor, leerObjeto, type ClienteServidor } from '@/lib/api-servidor'
import { avisarAdministradores } from '@/lib/push'
import { patronExacto, validarJoven } from '@/utils/validar-joven'

/** Tope para que nadie llene la lista de revisión con envíos falsos. */
const MAX_PENDIENTES = 300

const fallo = (error: string, status = 400) => NextResponse.json({ status: 'error', error }, { status })
const recibido = () =>
  NextResponse.json({ status: 'success', message: 'Recibimos tus datos. Un líder los confirmará.' })

/** ¿Es alguien ya registrado? Por nombre, o por celular y fecha de nacimiento (hay celulares compartidos). */
async function buscarJoven(supabase: ClienteServidor, nombre: string, celular: string, fecha: string) {
  const porNombre = await supabase
    .from('jovenes').select('id').ilike('nombre_completo', patronExacto(nombre)).eq('estado', 'activo').limit(1)
  if (porNombre.error) throw porNombre.error
  if (porNombre.data.length) return porNombre.data[0].id as string
  const porCelular = await supabase
    .from('jovenes').select('id').eq('celular', celular).eq('fecha_nacimiento', fecha).eq('estado', 'activo').limit(1)
  if (porCelular.error) throw porCelular.error
  return (porCelular.data[0]?.id as string | undefined) ?? null
}

// POST /api/joven/registro - Enlace público para registrarse o actualizar datos.
// Nunca cambia la lista de jóvenes ni revela quién está en ella: queda por confirmar.
export async function POST(request: NextRequest) {
  try {
    const cuerpo = await leerObjeto(request)
    if (!cuerpo) return fallo('Cuerpo de la petición inválido')
    if (!cuerpo.nombre_completo || !cuerpo.fecha_nacimiento || !cuerpo.celular) {
      return fallo('Campos obligatorios: nombre_completo, fecha_nacimiento, celular')
    }
    const validacion = validarJoven(cuerpo)
    if (validacion.error !== null) return fallo(validacion.error)
    if (cuerpo.consentimiento_datos_personales !== true) {
      return fallo('Se necesita la autorización de tratamiento de datos personales')
    }

    const { campos } = validacion
    const nombre = campos.nombre_completo as string
    const celular = campos.celular as string
    const supabase = clienteServidor()
    const jovenId = await buscarJoven(supabase, nombre, celular, campos.fecha_nacimiento as string)
    const fila = { joven_id: jovenId, nombre_completo: nombre, celular, datos: campos }

    // Si la misma persona vuelve a enviar, se reemplaza lo pendiente
    const previa = await supabase
      .from('solicitudes').select('id').eq('estado', 'pendiente').eq('celular', celular)
      .ilike('nombre_completo', patronExacto(nombre)).limit(1)
    if (previa.error) throw previa.error
    if (previa.data.length) {
      const { error } = await supabase.from('solicitudes').update(fila).eq('id', previa.data[0].id).eq('estado', 'pendiente')
      if (error) throw error
      return recibido()
    }

    const pendientes = await supabase.from('solicitudes').select('id').eq('estado', 'pendiente').limit(MAX_PENDIENTES)
    if (pendientes.error) throw pendientes.error
    if (pendientes.data.length >= MAX_PENDIENTES) return fallo('Hay muchos envíos por revisar. Intenta mañana.', 429)

    const { error } = await supabase.from('solicitudes').insert(fila)
    if (error) throw error

    // El aviso se envía después de responder: quien se registra no espera
    after(() => avisarAdministradores(supabase, {
      titulo: '🙌 Por confirmar',
      cuerpo: jovenId ? `${nombre} actualizó sus datos.` : `${nombre} se quiere registrar.`,
      url: '/dashboard/por-confirmar',
    }).catch((e) => console.warn('No se avisó del envío:', e)))

    return recibido()
  } catch (error) {
    console.error('Error en POST /api/joven/registro:', error)
    return fallo('No se pudo guardar. Intenta de nuevo.', 500)
  }
}
