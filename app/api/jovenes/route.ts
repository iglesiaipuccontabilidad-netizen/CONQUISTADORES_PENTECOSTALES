import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifyUserToken } from '@/lib/verify-token'
import { createCorsResponse, createCorsErrorResponse, createCorsOptionsResponse } from '@/utils/cors'

function getSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

function getUserClient(token: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

  return createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        authorization: `Bearer ${token}`,
      },
    },
  })
}

// OPTIONS /api/jovenes - CORS preflight
export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    }
  })
}

// GET /api/jovenes - Listar todos los jóvenes
export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient()
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.log('❌ No authorization header')
      return NextResponse.json(
        { error: 'Token de autorización requerido' },
        { status: 401 }
      )
    }

    const token = authHeader.split('Bearer ')[1]
    console.log('🔑 Token received, length:', token.length)

    // Verificar la firma del token con Supabase Auth
    const { user, error: authError } = await verifyUserToken(token)
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Token inválido' },
        { status: 401 }
      )
    }

    // Create userClient for queries (respects RLS)
    const userClient = getUserClient(token)

    console.log('✅ Auth user validated')

    // Verificar si es una búsqueda por nombre (para verificar duplicados)
    const { searchParams } = new URL(request.url)
    const nombreBusqueda = searchParams.get('nombre')

    if (nombreBusqueda) {
      // Búsqueda específica por nombre (case insensitive)
      const { data: jovenEncontrado, error: searchError } = await userClient
        .from('jovenes')
        .select('id, nombre_completo')
        .ilike('nombre_completo', nombreBusqueda)
        .eq('estado', 'activo')
        .limit(1)

      if (searchError) {
        console.error('Error al buscar joven por nombre:', searchError)
        return NextResponse.json({
          success: true,
          data: [],
        }, {
          headers: {
            'Access-Control-Allow-Origin': '*',
          }
        })
      }

      return NextResponse.json({
        success: true,
        data: jovenEncontrado || [],
      }, {
        headers: {
          'Access-Control-Allow-Origin': '*',
        }
      })
    }

    const { data: jovenes, error } = await userClient
      .from('jovenes')
      .select('id, nombre_completo, fecha_nacimiento, celular, grupo_id, estado, bautizado, sellado, servidor, simpatizante, created_at')
      .eq('estado', 'activo')
      .order('nombre_completo')

    if (error) {
      console.error('Error al obtener jóvenes:', error)
      return NextResponse.json(
        { error: 'Error al obtener jóvenes' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      data: jovenes || [],
      count: jovenes?.length || 0,
    }, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      }
    })
  } catch (error) {
    console.error('Error en GET /api/jovenes:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

// POST /api/jovenes - Crear nuevo joven
export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient()
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Token de autorización requerido' },
        { status: 401 }
      )
    }

    const token = authHeader.split('Bearer ')[1]
    const body = await request.json()

    // Verificar la firma del token con Supabase Auth
    const { user, error: authError } = await verifyUserToken(token)
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Token inválido' },
        { status: 401 }
      )
    }

    // Create userClient for mutations (respects RLS)
    const userClient = getUserClient(token)

    console.log('✅ Auth user validated for POST')

    // Solo se aceptan los campos editables del joven: el cliente no puede
    // fijar id, estado, created_at, edad u otras columnas internas.
    const allowedFields = [
      'nombre_completo', 'fecha_nacimiento', 'celular', 'direccion', 'grupo_id',
      'bautizado', 'sellado', 'servidor', 'simpatizante',
      'consentimiento_datos_personales',
    ]
    const insertData: Record<string, unknown> = {}
    for (const field of allowedFields) {
      if (body && field in body) {
        insertData[field] = body[field]
      }
    }

    if (!insertData.nombre_completo || !insertData.fecha_nacimiento || !insertData.celular) {
      return NextResponse.json(
        { error: 'Campos obligatorios: nombre_completo, fecha_nacimiento, celular' },
        { status: 400 }
      )
    }

    // Crear joven
    const { data: joven, error } = await userClient
      .from('jovenes')
      .insert(insertData)
      .select()
      .single()

    if (error) {
      console.error('Error al crear joven:', error)
      return NextResponse.json(
        { error: 'Error al crear joven' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      data: joven,
    }, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      }
    })
  } catch (error) {
    console.error('Error en POST /api/jovenes:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}