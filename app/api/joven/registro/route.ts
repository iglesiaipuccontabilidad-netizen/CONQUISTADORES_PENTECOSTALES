import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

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

// Función para validar celular colombiano
function validateCelular(celular: string): boolean {
  return /^[0-9]{10}$/.test(celular)
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_NOMBRE = 120
const MAX_DIRECCION = 200

// Fecha en formato YYYY-MM-DD y que exista en el calendario
function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

// POST /api/joven/registro - Registro público de joven (sin autenticación)
export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient()
  try {
    console.log('🟡 Iniciando POST /api/joven/registro');
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { status: 'error', error: 'Cuerpo de la petición inválido' },
        { status: 400 }
      )
    }

    // Validaciones básicas
    const {
      nombre_completo,
      fecha_nacimiento,
      celular,
      direccion,
      bautizado,
      sellado,
      servidor,
      simpatizante,
      consentimiento_datos_personales,
      grupo_id,
    } = body

    if (
      typeof nombre_completo !== 'string' || !nombre_completo.trim() ||
      typeof fecha_nacimiento !== 'string' || !fecha_nacimiento ||
      typeof celular !== 'string' || !celular
    ) {
      console.log('❌ Error: Campos obligatorios faltantes');
      return NextResponse.json(
        { status: 'error', error: 'Campos obligatorios: nombre_completo, fecha_nacimiento, celular' },
        { status: 400 }
      )
    }

    const nombreLimpio = nombre_completo.trim()
    if (nombreLimpio.length < 3 || nombreLimpio.length > MAX_NOMBRE) {
      return NextResponse.json(
        { status: 'error', error: `El nombre debe tener entre 3 y ${MAX_NOMBRE} caracteres` },
        { status: 400 }
      )
    }

    if (direccion != null && (typeof direccion !== 'string' || direccion.length > MAX_DIRECCION)) {
      return NextResponse.json(
        { status: 'error', error: `La dirección no puede superar ${MAX_DIRECCION} caracteres` },
        { status: 400 }
      )
    }

    if (!isValidDateString(fecha_nacimiento)) {
      return NextResponse.json(
        { status: 'error', error: 'La fecha de nacimiento no es válida (formato AAAA-MM-DD)' },
        { status: 400 }
      )
    }

    console.log('✅ Campos obligatorios validados');

    // Validar formato de celular
    if (!validateCelular(celular)) {
      console.log('❌ Error: Celular inválido');
      return NextResponse.json(
        { status: 'error', error: 'El celular debe tener 10 dígitos (ej: 3113678555)' },
        { status: 400 }
      )
    }

    // Calcular edad
    const birthDate = new Date(fecha_nacimiento)
    const today = new Date()
    let edad = today.getFullYear() - birthDate.getFullYear()
    const monthDiff = today.getMonth() - birthDate.getMonth()
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      edad--
    }

    // Validar rango de edad (12-35 años)
    if (edad < 12 || edad > 35) {
      console.log('❌ Error: Edad fuera de rango:', edad)
      return NextResponse.json(
        { status: 'error', error: 'Debes tener entre 12 y 35 años para registrarte' },
        { status: 400 }
      )
    }

    // Validar el grupo, si se envió: debe existir y estar activo
    let grupoIdValido: string | null = null
    if (grupo_id) {
      if (typeof grupo_id !== 'string' || !UUID_REGEX.test(grupo_id)) {
        return NextResponse.json(
          { status: 'error', error: 'El grupo seleccionado no es válido' },
          { status: 400 }
        )
      }
      const { data: grupo } = await supabase
        .from('grupos')
        .select('id')
        .eq('id', grupo_id)
        .eq('estado', 'activo')
        .maybeSingle()

      if (!grupo) {
        return NextResponse.json(
          { status: 'error', error: 'El grupo seleccionado no existe' },
          { status: 400 }
        )
      }
      grupoIdValido = grupo_id
    }

    // Verificar si ya existe un joven con el mismo nombre completo
    console.log('🔍 Verificando duplicado por nombre')
    const { data: existingJovenByName, error: nameCheckError } = await supabase
      .from('jovenes')
      .select('id')
      .eq('nombre_completo', nombreLimpio)
      .eq('estado', 'activo')
      .limit(1)
      .maybeSingle()

    if (nameCheckError) {
      console.log('❌ Error al verificar nombre duplicado:', nameCheckError)
      return NextResponse.json(
        { status: 'error', error: 'Error interno del servidor' },
        { status: 500 }
      )
    }

    if (existingJovenByName) {
      console.log('❌ Nombre duplicado encontrado:', existingJovenByName.id)
      return NextResponse.json(
        { 
          status: 'error',
          error: `Ya existe un joven registrado con el nombre "${nombreLimpio}". Por favor, verifica la información o usa un nombre diferente si es una persona distinta.` 
        },
        { status: 400 }
      )
    }

    // Verificar si ya existe un joven con el mismo celular
    console.log('📱 Verificando duplicado por celular')
    const { data: existingJovenByPhone, error: phoneCheckError } = await supabase
      .from('jovenes')
      .select('id')
      .eq('celular', celular)
      .eq('estado', 'activo')
      .limit(1)
      .maybeSingle()

    if (phoneCheckError) {
      console.log('❌ Error al verificar celular duplicado:', phoneCheckError)
      return NextResponse.json(
        { status: 'error', error: 'Error interno del servidor' },
        { status: 500 }
      )
    }

    // No se revela a quién pertenece el celular: este endpoint es público
    if (existingJovenByPhone) {
      console.log('❌ Celular duplicado encontrado:', existingJovenByPhone.id)
      return NextResponse.json(
        { 
          status: 'error',
          error: 'Este número de celular ya está registrado. Si crees que es un error, comunícate con un líder.' 
        },
        { status: 400 }
      )
    }

    // Preparar datos del joven
    const jovenData = {
      nombre_completo: nombreLimpio,
      fecha_nacimiento,
      edad,
      celular,
      direccion: direccion?.trim() || null,
      grupo_id: grupoIdValido,
      estado: 'activo',
      bautizado: Boolean(bautizado),
      sellado: Boolean(sellado),
      servidor: Boolean(servidor),
      simpatizante: Boolean(simpatizante),
      consentimiento_datos_personales: Boolean(consentimiento_datos_personales),
      created_at: new Date().toISOString(),
    }

    // Crear joven
    console.log('💾 Insertando joven')
    const { data: joven, error } = await supabase
      .from('jovenes')
      .insert(jovenData)
      .select('id')
      .single()

    if (error) {
      console.error('❌ Error al crear joven:', { code: error.code, message: error.message })
      return NextResponse.json(
        { 
          status: 'error',
          error: 'Error al procesar el registro. Inténtalo de nuevo.' 
        },
        { status: 500 }
      )
    }

    // Registrar log de actividad
    try {
      await supabase
        .from('actividad_usuarios')
        .insert({
          accion: 'CREATE',
          tabla_afectada: 'jovenes',
          registro_id: joven.id,
          detalles: { mensaje: `Joven creado: ${nombreLimpio}` },
          usuario_id: null, // TODO: Obtener usuario autenticado
          created_at: new Date().toISOString(),
        })
    } catch (logError) {
      console.warn('Error al registrar log de actividad:', logError)
      // No fallar el registro por un error en el log
    }

    // Solo se devuelve el id: el endpoint es público y no debe reenviar datos personales
    return NextResponse.json({
      status: 'success',
      joven: { id: joven.id },
      message: 'Joven creado exitosamente.',
    })
  } catch (error) {
    console.error('❌ Error en POST /api/joven/registro:', error)
    console.error('❌ Stack trace:', error instanceof Error ? error.stack : 'No stack trace available')
    return NextResponse.json(
      { status: 'error', error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}