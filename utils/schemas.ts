/**
 * Zod validation schemas for forms
 */

import { z } from 'zod'
import { validatorsColombia } from './validators'

// Login Schema
export const loginSchema = z.object({
  email: z.string().email('Escribe un correo válido, por ejemplo nombre@correo.com'),
  password: z.string().min(1, 'Escribe tu contraseña'),
})

export type LoginFormType = z.infer<typeof loginSchema>

// Registro Joven Schema
export const registroJovenSchema = z.object({
  nombre_completo: z.string().trim().min(3, 'Escribe el nombre completo').max(120, 'El nombre es demasiado largo'),
  fecha_nacimiento: z.string().refine(
    (date: string) => validatorsColombia.validateAgeRange(date),
    'Debes tener entre 12 y 35 años'
  ),
  celular: z
    .string()
    .refine(
      (celular: string) => validatorsColombia.validateCelular(celular),
      'Escribe los 10 números del celular'
    ),
  estados: z.array(z.string()).min(1, 'Elige al menos una opción'),
  consentimientos: z.object({
    datos_personales: z.boolean().refine((val: boolean) => val === true, {
      message: 'Debes aceptar el tratamiento de datos personales',
    }),
  }),
})

/**
 * Formulario del panel para registrar o editar un joven. Al editar, el rango
 * de edad solo se exige si cambia la fecha: quien ya pasó de 35 se puede editar.
 */
export const jovenFormSchema = (fechaActual?: string) => z.object({
  nombre_completo: z.string().trim().min(3, 'Escribe el nombre completo').max(120, 'El nombre es demasiado largo'),
  fecha_nacimiento: z.string().min(1, 'Elige la fecha de nacimiento').refine(
    (fecha) => !fecha || fecha === fechaActual || validatorsColombia.validateAgeRange(fecha),
    'Debe tener entre 12 y 35 años'
  ),
  celular: z.string().refine(validatorsColombia.validateCelular, 'Escribe los 10 números del celular'),
  direccion: z.string().trim().max(200, 'La dirección es demasiado larga'),
  grupo_id: z.string(),
  bautizado: z.boolean(),
  sellado: z.boolean(),
  servidor: z.boolean(),
  simpatizante: z.boolean(),
  consentimiento: z.boolean().refine((v) => v, 'Se necesita la autorización para guardar los datos'),
})

export type JovenFormValues = z.infer<ReturnType<typeof jovenFormSchema>>

export const nuevaContrasenaSchema = z.object({
  password: z.string().min(8, 'Usa al menos 8 caracteres'),
  confirmar: z.string(),
}).refine((d) => d.password === d.confirmar, {
  message: 'Las contraseñas no coinciden',
  path: ['confirmar'],
})

export type NuevaContrasenaValues = z.infer<typeof nuevaContrasenaSchema>

export type RegistroJovenFormType = z.infer<typeof registroJovenSchema>

