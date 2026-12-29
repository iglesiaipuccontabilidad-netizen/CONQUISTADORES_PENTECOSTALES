import { NextRequest, NextResponse } from 'next/server'
import { errorInterno, exigirUsuario, leerObjeto, responderError, traerTodo } from '@/lib/api-servidor'
import { esRepetido, GRUPO_REPETIDO, validarGrupo, conLideresJovenes } from '@/lib/validar-grupo'

// GET /api/grupos - Grupos activos: el líder solo ve los suyos
export async function GET(request: NextRequest) {
  try {
    const acceso = await exigirUsuario(request)
    if (acceso.respuesta) return acceso.respuesta
    const { supabase, usuario } = acceso

    const gestiona = usuario.rol === 'admin' || usuario.rol === 'lider'
    let consulta = supabase
      .from('grupos')
      // El correo del líder solo lo ven quienes gestionan grupos
      .select(`*, lider:users!grupos_lider_id_fkey(id, nombre_completo${gestiona ? ', email' : ''})`)
      .eq('estado', 'activo')
      .order('nombre')
    if (usuario.rol === 'lider') consulta = consulta.eq('lider_id', usuario.id)

    const [{ data: grupos, error }, { data: jovenes, error: errorJovenes }] = await Promise.all([
      consulta,
      traerTodo<{ grupo_id: string }>((desde, hasta) =>
        supabase.from('jovenes').select('grupo_id').eq('estado', 'activo').not('grupo_id', 'is', null).order('id').range(desde, hasta)
      ),
    ])
    if (error || errorJovenes) return errorInterno('GET /api/grupos', error ?? errorJovenes, 'Error al obtener grupos')

    const conteo = new Map<string, number>()
    for (const { grupo_id } of jovenes) conteo.set(grupo_id, (conteo.get(grupo_id) ?? 0) + 1)
    const conNombres = gestiona ? await conLideresJovenes(supabase, grupos ?? []) : grupos ?? []
    const data = conNombres.map((grupo) => ({ ...grupo, integrantes_count: conteo.get(grupo.id) ?? 0 }))

    return NextResponse.json({ success: true, data, count: data.length })
  } catch (error) {
    return errorInterno('GET /api/grupos', error)
  }
}

// POST /api/grupos - Crear grupo (solo admin)
export async function POST(request: NextRequest) {
  try {
    const acceso = await exigirUsuario(request)
    if (acceso.respuesta) return acceso.respuesta
    const { supabase, usuario } = acceso
    if (usuario.rol !== 'admin') return responderError('No tienes permisos para crear grupos', 403)

    const cuerpo = await leerObjeto(request)
    if (!cuerpo) return responderError('Cuerpo de la petición inválido', 400)
    const validacion = await validarGrupo(
      supabase,
      { ...cuerpo, nombre: cuerpo.nombre, lider_id: cuerpo.lider_id },
      ['nombre', 'descripcion', 'lider_id', 'lider_joven_id']
    )
    if (validacion.error !== null) return responderError(validacion.error, 400)

    const { data, error } = await supabase.from('grupos').insert({ ...validacion.campos, created_by: usuario.id }).select().single()
    if (error) return esRepetido(error) ? responderError(GRUPO_REPETIDO, 400) : errorInterno('POST /api/grupos', error, 'Error al crear grupo')
    return NextResponse.json({ success: true, data })
  } catch (error) {
    return errorInterno('POST /api/grupos', error)
  }
}
