import { calcularEdad } from '@/utils/fechas'
import { traerTodo, type ClienteServidor } from './api-servidor'
import { nombreComparable, type Persona } from './coincidencias'

/** Jóvenes activos con lo necesario para reconocer a una persona. */
export async function listarRegistrados(supabase: ClienteServidor) {
  const { data, error } = await traerTodo<Persona>((desde, hasta) =>
    supabase.from('jovenes').select('id, nombre_completo, fecha_nacimiento, celular').eq('estado', 'activo').order('id').range(desde, hasta)
  )
  if (error) throw error
  return data
}

/** Motivo por el que no se puede crear (nombre o celular repetidos), o null. */
export async function motivoRepetido(
  supabase: ClienteServidor,
  campos: Record<string, unknown>,
  { permitirCelular = false } = {}
): Promise<string | null> {
  const nombre = campos.nombre_completo as string
  // Se compara sin tildes ni mayúsculas: "Maria" y "María" son la misma persona
  const registrados = await listarRegistrados(supabase)
  if (registrados.some((j) => nombreComparable(j.nombre_completo) === nombreComparable(nombre))) {
    return `Ya existe un joven registrado con el nombre "${nombre}". Si es otra persona, agrega su segundo nombre o apellido.`
  }
  if (permitirCelular) return null
  const mismoCelular = await supabase
    .from('jovenes').select('id').eq('celular', campos.celular).eq('estado', 'activo').limit(1)
  if (mismoCelular.error) throw mismoCelular.error
  return mismoCelular.data.length ? 'Este número de celular ya está registrado.' : null
}

export async function insertarJoven(
  supabase: ClienteServidor,
  campos: Record<string, unknown>,
  grupoId: string | null,
  actorId: string
): Promise<string> {
  const ahora = new Date().toISOString()
  const { data, error } = await supabase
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
  if (error) throw error
  await registrarActividad(supabase, actorId, 'CREATE', data.id, `Joven creado: ${campos.nombre_completo}`)
  return data.id as string
}

/** Si el registro de actividad falla, el cambio ya quedó guardado. */
export async function registrarActividad(
  supabase: ClienteServidor,
  actorId: string,
  accion: 'CREATE' | 'UPDATE',
  jovenId: string,
  mensaje: string
) {
  const { error } = await supabase
    .from('actividad_usuarios')
    .insert({ usuario_id: actorId, accion, tabla_afectada: 'jovenes', registro_id: jovenId, detalles: { mensaje } })
  if (error) console.warn('No se guardó la actividad:', error.message)
}
