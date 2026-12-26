import type { Grupo, Joven } from '../types/index'
import { calcularEdad, MESES, partesFecha } from './fechas'
import { formatearCelular } from './whatsapp'

export type TipoReporte = 'general' | 'cumpleanos' | 'estado' | 'grupos' | 'ingresos'

export interface TablaReporte {
  titulo: string
  columnas: string[]
  filas: string[][]
}

const ESTADOS = [
  ['bautizado', 'Bautizados'], ['sellado', 'Sellados'], ['servidor', 'Servidores'], ['simpatizante', 'Simpatizantes'],
] as const

const si = (valor: boolean) => (valor ? 'Sí' : 'No')
const capital = (texto: string) => texto[0].toUpperCase() + texto.slice(1)
export const porcentaje = (parte: number, total: number) => (total ? `${Math.round((parte / total) * 100)}%` : '0%')

function fechaCorta(fecha: string) {
  const f = partesFecha(fecha)
  return f ? `${String(f.dia).padStart(2, '0')}/${String(f.mes).padStart(2, '0')}/${f.anio}` : 'Sin fecha'
}

function conteoEstados(jovenes: Joven[]) {
  const filas = ESTADOS.map(([key, label]) => {
    const n = jovenes.filter((j) => j[key]).length
    return [label, String(n), porcentaje(n, jovenes.length)]
  })
  const sin = jovenes.filter((j) => ESTADOS.every(([key]) => !j[key])).length
  return [...filas, ['Sin estado', String(sin), porcentaje(sin, jovenes.length)]]
}

/** Registros por mes de los últimos 12 meses, del más antiguo al actual. */
export function registrosPorMes(jovenes: Joven[], hoy = new Date()) {
  return Array.from({ length: 12 }, (_, i) => {
    const mes = new Date(hoy.getFullYear(), hoy.getMonth() - 11 + i, 1)
    const total = jovenes.filter((j) => {
      const creado = new Date(j.created_at)
      return creado.getFullYear() === mes.getFullYear() && creado.getMonth() === mes.getMonth()
    }).length
    return { mes: MESES[mes.getMonth()], anio: mes.getFullYear(), total }
  })
}

/** Tablas de cada reporte; las usan la vista previa y el PDF. */
export function tablasReporte(tipo: TipoReporte, { jovenes, grupos, mes }: { jovenes: Joven[]; grupos: Grupo[]; mes: number }): TablaReporte[] {
  switch (tipo) {
    case 'general':
      return [
        {
          titulo: 'Resumen',
          columnas: ['Dato', 'Cantidad', 'Del total'],
          filas: [['Jóvenes', String(jovenes.length), porcentaje(jovenes.length, jovenes.length)], ...conteoEstados(jovenes)],
        },
        {
          titulo: 'Lista de jóvenes',
          columnas: ['Nombre', 'Nacimiento', 'Edad', 'Celular', 'Baut.', 'Sell.', 'Serv.', 'Simp.'],
          filas: jovenes.map((j) => [
            j.nombre_completo, fechaCorta(j.fecha_nacimiento), String(calcularEdad(j.fecha_nacimiento)), formatearCelular(j.celular),
            si(j.bautizado), si(j.sellado), si(j.servidor), si(j.simpatizante),
          ]),
        },
      ]
    case 'cumpleanos': {
      const anio = new Date().getFullYear()
      const delMes = jovenes
        .flatMap((j) => { const f = partesFecha(j.fecha_nacimiento); return f?.mes === mes ? [{ j, f }] : [] })
        .sort((a, b) => a.f.dia - b.f.dia)
      return [{
        titulo: `Cumpleaños de ${MESES[mes - 1]}`,
        columnas: ['Día', 'Nombre', 'Cumple', 'Celular'],
        filas: delMes.map(({ j, f }) => [String(f.dia), j.nombre_completo, `${anio - f.anio} años`, formatearCelular(j.celular)]),
      }]
    }
    case 'estado':
      return [{ titulo: 'Estado espiritual', columnas: ['Estado', 'Jóvenes', 'Del total'], filas: conteoEstados(jovenes) }]
    case 'grupos': {
      const sinGrupo = jovenes.filter((j) => !j.grupo_id).length
      return [{
        titulo: 'Grupos',
        columnas: ['Grupo', 'Líder', 'Jóvenes'],
        filas: [
          ...grupos.map((g) => [g.nombre, g.lider?.nombre_completo ?? 'Sin líder', String(jovenes.filter((j) => j.grupo_id === g.id).length)]),
          ...(sinGrupo ? [['Sin grupo', '', String(sinGrupo)]] : []),
        ],
      }]
    }
    case 'ingresos':
      return [{
        titulo: 'Nuevos registros por mes',
        columnas: ['Mes', 'Registros'],
        filas: registrosPorMes(jovenes).map((m) => [`${capital(m.mes)} ${m.anio}`, String(m.total)]),
      }]
  }
}

/** Arma el PDF. La librería se carga solo cuando se necesita. */
export async function crearPdf(titulo: string, tablas: TablaReporte[]) {
  const [{ default: JsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new JsPDF()
  const ancho = doc.internal.pageSize.getWidth()
  const alto = doc.internal.pageSize.getHeight()

  doc.setFillColor('#00338D').rect(0, 0, ancho, 36, 'F')
  doc.setTextColor('#FFFFFF').setFontSize(18).text('CONQUISTADORES IPUC UNÁNIMES', ancho / 2, 16, { align: 'center' })
  doc.setFontSize(12).text(titulo, ancho / 2, 26, { align: 'center' })
  doc.setTextColor('#475569').setFontSize(10).text(`Generado el ${new Date().toLocaleDateString('es-CO', { dateStyle: 'long' })}`, 14, 45)

  let y = 56
  for (const tabla of tablas) {
    if (y > alto - 50) { doc.addPage(); y = 20 }
    doc.setTextColor('#00338D').setFontSize(13).text(tabla.titulo, 14, y)
    if (tabla.filas.length === 0) {
      doc.setTextColor('#475569').setFontSize(11).text('No hay datos para mostrar.', 14, y + 9)
      y += 20
      continue
    }
    const muchas = tabla.columnas.length > 5
    autoTable(doc, {
      startY: y + 4,
      head: [tabla.columnas],
      body: tabla.filas,
      theme: 'striped',
      margin: { left: 14, right: 14, top: 18, bottom: 20 },
      headStyles: { fillColor: '#00338D', textColor: '#FFFFFF' },
      styles: { fontSize: muchas ? 8.5 : 10, cellPadding: muchas ? 2 : 3, overflow: 'linebreak' },
      columnStyles: muchas ? { 0: { cellWidth: 52 } } : {},
      rowPageBreak: 'avoid',
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14
  }

  const paginas = doc.getNumberOfPages()
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i).setTextColor('#475569').setFontSize(8)
    doc.text('Conquistadores Pentecostales, IPUC Unánimes', 14, alto - 9)
    doc.text(`Página ${i} de ${paginas}`, ancho - 14, alto - 9, { align: 'right' })
  }
  return doc
}
