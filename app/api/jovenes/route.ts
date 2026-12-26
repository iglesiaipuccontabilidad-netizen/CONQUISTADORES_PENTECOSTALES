import { NextRequest, NextResponse } from 'next/server'
import { clienteUsuario, errorInterno, exigirUsuario, traerTodo } from '@/lib/api-servidor'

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
