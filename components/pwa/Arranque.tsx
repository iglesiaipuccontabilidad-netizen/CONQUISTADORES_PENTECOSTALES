'use client';

import { useEffect } from 'react';
import { escucharInstalacion } from '@/hooks/useInstalar';

/** Tareas al abrir la app: registrar el service worker y atender enlaces del correo. */
export default function Arranque() {
  useEffect(() => {
    // Si Supabase no tiene permitida la dirección exacta, el enlace para cambiar
    // la contraseña llega a otra página: aquí se lleva a la correcta.
    const { hash, pathname } = window.location;
    if (pathname !== '/nueva-contrasena' && /type=recovery|error_code=otp_expired/.test(hash)) {
      window.location.replace(`/nueva-contrasena${hash}`);
      return;
    }

    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {});
    }
    return escucharInstalacion();
  }, []);

  return null;
}
