import { after, NextRequest, NextResponse } from 'next/server'
import { clienteServidor, esUuid, leerObjeto } from '@/lib/api-servidor'
import { avisarAdministradores } from '@/lib/push'
import { calcularEdad } from '@/utils/fechas'
import { patronExacto, validarJoven } from '@/utils/validar-joven'

const fallo = (error: string, status = 400) => NextResponse.json({ status: 'error', error }, { status })

function falloInterno(donde: string, error: unknown) {
  console.error(`Error en POST /api/joven/registro (${donde}):`, error)
  return fallo('No se pudo guardar el registro. Intenta de nuevo.', 500)
}

// POST /api/joven/registro - Registro público de joven (sin autenticación)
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
    const supabase = clienteServidor()

    // El grupo es opcional, pero si viene debe existir y estar activo
    const grupoId = cuerpo.grupo_id || null
    if (grupoId !== null) {
      if (!esUuid(grupoId)) return fallo('El grupo seleccionado no es válido')
      const { data: grupo, error } = await supabase
        .from('grupos').select('id').eq('id', grupoId).eq('estado', 'activo').maybeSingle()
      if (error) return falloInterno('grupo', error)
      if (!grupo) return fallo('El grupo seleccionado no existe')
    }

    const { data: mismoNombre, error: errorNombre } = await supabase
      .from('jovenes').select('id').ilike('nombre_completo', patronExacto(nombre)).eq('estado', 'activo').limit(1)
    if (errorNombre) return falloInterno('nombre repetido', errorNombre)
    if (mismoNombre.length) {
      return fallo(`Ya existe un joven registrado con el nombre "${nombre}". Si es otra persona, agrega su segundo nombre o apellido.`)
    }

    // No se revela a quién pertenece el celular: este endpoint es público
    const { data: mismoCelular, error: errorCelular } = await supabase
      .from('jovenes').select('id').eq('celular', campos.celular).eq('estado', 'activo').limit(1)
    if (errorCelular) return falloInterno('celular repetido', errorCelular)
    if (mismoCelular.length) {
      return fallo('Este número de celular ya está registrado. Si crees que es un error, comunícate con un líder.')
    }

    const ahora = new Date().toISOString()
    const { data: joven, error } = await supabase
      .from('jovenes')
      .insert({
        bautizado: false,
        sellado: false,
        servidor: false,
        simpatizante: false,
        direccion: null,
        ...campos,
        edad: calcularEdad(campos.fecha_nacimiento as string),
        grupo_id: grupoId,
        estado: 'activo',
        consentimiento_datos_personales: true,
        created_at: ahora,
      })
      .select('id')
      .single()
    if (error) return falloInterno('guardar', error)

    // Si el registro de actividad falla, el joven ya quedó guardado
    const { error: errorActividad } = await supabase.from('actividad_usuarios').insert({
      accion: 'CREATE',
      tabla_afectada: 'jovenes',
      registro_id: joven.id,
      detalles: { mensaje: `Joven creado: ${nombre}` },
      usuario_id: null,
      created_at: ahora,
    })
    if (errorActividad) console.warn('No se guardó la actividad del registro:', errorActividad.message)

    // El aviso se envía después de responder: quien se registra no espera
    after(() => avisarAdministradores(supabase, {
      titulo: '🙌 Nuevo registro',
      cuerpo: `${nombre} se acaba de registrar.`,
      url: `/dashboard/jovenes/${joven.id}`,
    }).catch((e) => console.warn('No se avisó del registro:', e)))

    // Solo se devuelve el id: el endpoint es público y no debe reenviar datos personales
    return NextResponse.json({ status: 'success', joven: { id: joven.id }, message: 'Joven creado exitosamente.' })
  } catch (error) {
    return falloInterno('inesperado', error)
  }
}
