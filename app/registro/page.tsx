'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import EstadosSelector from '@/components/dashboard/EstadosSelector'
import { ESTADOS } from '@/components/dashboard/estados'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import apiClient from '@/utils/api-client'
import { useUnaVez } from '@/hooks/useUnaVez'
import { mensajeDeError } from '@/utils/errores'
import { calcularEdad, fechaISO } from '@/utils/fechas'
import { registroJovenSchema, type RegistroJovenFormType } from '@/utils/schemas'
import { validatorsColombia } from '@/utils/validators'

const tarjeta = 'bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5'
const campo = 'h-13 rounded-xl text-base md:text-base bg-white'

export default function RegistroPage() {
  const [registrado, setRegistrado] = useState('')
  const listoRef = useRef<HTMLHeadingElement>(null)

  const form = useForm<RegistroJovenFormType>({
    resolver: zodResolver(registroJovenSchema),
    mode: 'onTouched',
    defaultValues: { nombre_completo: '', fecha_nacimiento: '', celular: '', estados: [], consentimientos: { datos_personales: false } },
  })
  const { control, setValue, setError, formState: { errors, isSubmitting } } = form
  const [fecha, estados] = useWatch({ control, name: ['fecha_nacimiento', 'estados'] })

  useEffect(() => {
    if (registrado) { window.scrollTo(0, 0); listoRef.current?.focus() }
  }, [registrado])

  const unaVez = useUnaVez()
  const enviar = form.handleSubmit((datos) => unaVez(async () => {
    try {
      const marcado = (label: string) => datos.estados.includes(label)
      await apiClient.post('/joven/registro', {
        nombre_completo: datos.nombre_completo,
        fecha_nacimiento: datos.fecha_nacimiento,
        celular: validatorsColombia.formatCelular(datos.celular),
        bautizado: marcado('Bautizado'),
        sellado: marcado('Sellado'),
        servidor: marcado('Servidor'),
        simpatizante: marcado('Simpatizante'),
        consentimiento_datos_personales: datos.consentimientos.datos_personales,
      })
      setRegistrado(datos.nombre_completo.trim().split(' ')[0])
      form.reset()
    } catch (error) {
      const mensaje = mensajeDeError(error, 'No se pudo enviar. Revisa tu conexión e intenta de nuevo.')
      const destino = /celular/i.test(mensaje) ? 'celular' : 'root'
      setError(destino, { message: mensaje }, { shouldFocus: true })
    }
  }))

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="bg-[#00338D] text-white">
        <div className="max-w-2xl mx-auto px-4 pt-3 pb-7">
          <Link href="/" className="inline-flex items-center gap-2 min-h-11 font-semibold text-blue-100"><ArrowLeft size={18} aria-hidden /> Inicio</Link>
          <p className="mt-1 text-2xl sm:text-3xl font-bold">Conquistadores Pentecostales</p>
          <p className="mt-3 text-blue-100 leading-relaxed max-w-prose">
            “Ninguno tenga en poco tu juventud, sino sé ejemplo de los creyentes en palabra, conducta, amor, espíritu, fe y pureza.”
            <span className="block mt-1 font-semibold text-[#F5A623]">1 Timoteo 4:12</span>
          </p>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
        {registrado ? (
          <section className="bg-white border border-slate-200 rounded-2xl px-6 py-10 text-center">
            <CheckCircle2 size={56} className="mx-auto text-emerald-600" aria-hidden />
            <h1 ref={listoRef} tabIndex={-1} className="mt-4 text-2xl font-bold outline-none">¡Gracias, {registrado}!</h1>
            <p className="mt-2 text-slate-600">Recibimos tus datos. Un líder los confirmará pronto.</p>
            <div className="mt-7 flex flex-col sm:flex-row justify-center gap-3">
              <Button asChild className="h-12 px-6 rounded-xl text-base font-semibold bg-[#00338D] hover:bg-[#002a75]"><Link href="/">Ir al inicio</Link></Button>
              <Button variant="outline" onClick={() => setRegistrado('')} className="h-12 px-6 rounded-xl text-base font-semibold">Enviar los de otra persona</Button>
            </div>
          </section>
        ) : (
          <Form {...form}>
            <form onSubmit={enviar} noValidate className="space-y-4">
              <h1 className="text-xl font-bold">Registro de jóvenes</h1>
              <p className="text-slate-600">¿Ya estás registrado? Llena el formulario otra vez para actualizar tus datos.</p>

              <section className={tarjeta} aria-label="Tus datos">
                <FormField control={control} name="nombre_completo" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="font-semibold">Nombre completo</FormLabel>
                    <FormControl><Input {...field} autoComplete="name" autoCapitalize="words" className={campo} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid sm:grid-cols-2 gap-5 items-start">
                  <FormField control={control} name="fecha_nacimiento" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-semibold">Fecha de nacimiento</FormLabel>
                      <FormControl><Input {...field} type="date" autoComplete="bday" max={fechaISO()} className={campo} /></FormControl>
                      {!errors.fecha_nacimiento && <FormDescription className="text-slate-600">{fecha ? `${calcularEdad(fecha)} años` : 'Entre 12 y 35 años'}</FormDescription>}
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={control} name="celular" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-semibold">Celular</FormLabel>
                      <FormControl><Input {...field} type="tel" inputMode="tel" autoComplete="tel-national" placeholder="300 123 4567" className={campo} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
              </section>

              <section className={tarjeta}>
                <fieldset aria-describedby={errors.estados ? 'error-estados' : undefined}>
                  <legend className="font-semibold">¿Cuál es tu situación espiritual?</legend>
                  <p className="text-slate-600 text-sm mt-1 mb-3">Puedes marcar varias.</p>
                  <EstadosSelector
                    valor={{ bautizado: estados.includes('Bautizado'), sellado: estados.includes('Sellado'), servidor: estados.includes('Servidor'), simpatizante: estados.includes('Simpatizante') }}
                    onChange={(key, marcado) => {
                      const { label } = ESTADOS.find((e) => e.key === key)!
                      setValue('estados', marcado ? [...estados, label] : estados.filter((e) => e !== label), { shouldValidate: true })
                    }}
                    disabled={isSubmitting}
                  />
                  {errors.estados && <p id="error-estados" role="alert" className="mt-3 text-sm text-destructive">{errors.estados.message}</p>}
                </fieldset>
              </section>

              <FormField control={control} name="consentimientos.datos_personales" render={({ field }) => (
                <FormItem className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6">
                  <div className="flex items-start gap-3">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} onBlur={field.onBlur} className="size-6 mt-0.5 border-slate-400 data-[state=checked]:bg-[#00338D] data-[state=checked]:border-[#00338D]" />
                    </FormControl>
                    <FormLabel className="block text-base font-normal leading-snug text-slate-800 cursor-pointer">
                      Autorizo el tratamiento de mis datos personales (Ley 1581 de 2012).
                    </FormLabel>
                  </div>
                  <FormMessage />
                </FormItem>
              )} />

              {errors.root && <p role="alert" className="text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">{errors.root.message}</p>}

              <Button type="submit" disabled={isSubmitting} className="w-full h-14 rounded-xl text-lg font-bold bg-[#F5A623] hover:bg-[#ffb63f] text-[#1A1A1A]">
                {isSubmitting ? 'Enviando…' : 'Enviar mis datos'}
              </Button>
            </form>
          </Form>
        )}
      </main>
    </div>
  )
}
