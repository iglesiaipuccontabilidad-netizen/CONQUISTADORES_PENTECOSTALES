import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Conquistadores Pentecostales',
    short_name: 'Conquistadores',
    description: 'Registro y acompañamiento de los jóvenes de la congregación.',
    lang: 'es',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#00338D',
    theme_color: '#00338D',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Registrar joven', url: '/dashboard/jovenes/nuevo' },
      { name: 'Cumpleaños', url: '/dashboard/cumpleanos' },
    ],
  };
}
