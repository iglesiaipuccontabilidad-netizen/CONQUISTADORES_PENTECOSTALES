/**
 * Validation utilities for forms
 */

import { calcularEdad } from './fechas'

/** Deja los 10 dígitos del celular aunque lo escriban con +57, espacios o guiones. */
const soloDigitos = (celular: string) => {
  const digitos = celular.replace(/\D/g, '')
  return digitos.length === 12 && digitos.startsWith('57') ? digitos.slice(2) : digitos
}

export const validatorsColombia = {
  // Validate Colombian phone number
  validateCelular: (celular: string): boolean => {
    const celularRegex = /^[0-9]{10}$/
    return celularRegex.test(soloDigitos(celular))
  },

  // Format Colombian phone number
  formatCelular: (celular: string): string => {
    const digits = soloDigitos(celular)
    if (digits.length === 10) {
      return digits
    }
    return celular
  },

  // Calculate age from birth date
  calculateAge: (birthDate: string): number => calcularEdad(birthDate),

  // Validate age range (12-35 years)
  validateAgeRange: (birthDate: string): boolean => {
    const age = validatorsColombia.calculateAge(birthDate)
    return age >= 12 && age <= 35
  },
}
