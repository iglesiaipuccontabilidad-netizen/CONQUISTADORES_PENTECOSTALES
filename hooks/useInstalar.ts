'use client'

import { useSyncExternalStore } from 'react'

/** Evento de Chrome y Edge que permite ofrecer la instalación desde un botón propio. */
interface EventoInstalar extends Event {
  prompt: () => Promise<void>
}

let evento: EventoInstalar | null = null
const oyentes = new Set<() => void>()

function cambiar(nuevo: EventoInstalar | null) {
  evento = nuevo
  oyentes.forEach((avisar) => avisar())
}

/** Se llama una vez al abrir la app: el navegador avisa muy pronto. */
export function escucharInstalacion() {
  const alPoder = (e: Event) => { e.preventDefault(); cambiar(e as EventoInstalar) }
  const alInstalar = () => cambiar(null)
  window.addEventListener('beforeinstallprompt', alPoder)
  window.addEventListener('appinstalled', alInstalar)
  return () => {
    window.removeEventListener('beforeinstallprompt', alPoder)
    window.removeEventListener('appinstalled', alInstalar)
  }
}

const suscribir = (avisar: () => void) => { oyentes.add(avisar); return () => { oyentes.delete(avisar) } }

export function useInstalar() {
  const disponible = useSyncExternalStore(suscribir, () => evento, () => null)
  const instalada = useSyncExternalStore(
    suscribir,
    () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true,
    () => false,
  )
  return {
    instalada,
    instalar: disponible ? async () => { await disponible.prompt(); cambiar(null) } : null,
  }
}
