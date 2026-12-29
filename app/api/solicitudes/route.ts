import { NextRequest, NextResponse } from 'next/server'
import { buscarCoincidencia } from '@/lib/coincidencias'
import { listarRegistrados } from '@/lib/jovenes-nuevos'
import { errorInterno, exigirUsuario, responderError } from '@/lib/api-servidor'

const COLUMNAS = 'id, nombre_completo, fecha_nacimiento, celular, bautizado, sellado, servidor, simpatizante'

// GET /api/solicitudes - Envíos del enlace público por confirmar (solo admin)
export async function GET(request: NextRequest) {
  try {
    const acceso = await exigirUsuario(request)
    if (acceso.respuesta) return acceso.respuesta
    const { supabase, usuario } = acceso
    if (usuario.rol !== 'admin') return responderError('Solo un administrador puede confirmar datos', 403)

    const { data, error } = await supabase
      .from('solicitudes').select('id, joven_id, nombre_completo, celular, datos, creada')
      .eq('estado', 'pendiente').order('creada').limit(300)
    if (error) throw error

    const ids = data.flatMap((s) => (s.joven_id ? [s.joven_id] : []))
    const celulares = data.flatMap((s) => (s.joven_id ? [] : [s.celular]))
    const [actuales, conCelular] = await Promise.all([
      ids.length ? supabase.from('jovenes').select(COLUMNAS).in('id', ids).eq('estado', 'activo') : { data: [], error: null },
      celulares.length ? supabase.from('jovenes').select('celular, nombre_completo').in('celular', celulares).eq('estado', 'activo') : { data: [], error: null },
    ])
    if (actuales.error || conCelular.error) throw actuales.error ?? conCelular.error

    // Para que el administrador diga quién es cuando el nombre no coincide
    const registrados = data.length ? await listarRegistrados(supabase) : []
    const lista = data.map((s) => ({
      id: s.id,
      tipo: s.joven_id ? 'actualizacion' : 'registro',
      joven_id: s.joven_id,
      parecidos: buscarCoincidencia(
        { nombre_completo: s.nombre_completo, celular: s.celular, fecha_nacimiento: s.datos.fecha_nacimiento }, registrados
      ).parecidos.filter((p) => p.id !== s.joven_id).map((p) => ({ id: p.id, nombre_completo: p.nombre_completo })),
      creada: s.creada,
      nombre_completo: s.nombre_completo,
      datos: s.datos,
      actual: actuales.data!.find((j) => j.id === s.joven_id) ?? null,
      mismo_celular: s.joven_id ? null : conCelular.data!.find((j) => j.celular === s.celular)?.nombre_completo ?? null,
    }))
    return NextResponse.json({ success: true, data: lista })
  } catch (error) {
    return errorInterno('GET /api/solicitudes', error, 'Error al obtener los envíos')
  }
}
