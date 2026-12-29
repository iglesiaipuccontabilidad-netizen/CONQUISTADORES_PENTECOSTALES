'use client';

import { Copy, Download, LogOut, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { TarjetaNotificaciones } from '@/components/dashboard/Notificaciones';
import NuevaContrasenaForm from '@/components/auth/NuevaContrasenaForm';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useInstalar } from '@/hooks/useInstalar';
import { useLogout } from '@/hooks/useLogout';
import { etiquetaRol } from '@/lib/usuarios';

const tarjeta = 'bg-white border border-slate-200 rounded-2xl p-5 md:p-6';
const boton = 'h-12 px-5 rounded-xl text-base font-semibold';

export default function AjustesPage() {
  const { session } = useAuth();
  const { data: usuario } = useCurrentUser();
  const { instalada, instalar } = useInstalar();
  const cerrarSesion = useLogout();

  const enlace = typeof window === 'undefined' ? '' : `${window.location.origin}/registro`;
  const esIOS = typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace);
      toast.success('Enlace copiado');
    } catch {
      toast.error('No se pudo copiar. Mantén presionado el enlace para copiarlo.');
    }
  };
  const compartir = () =>
    navigator.share({ title: 'Registro de jóvenes', text: 'Regístrate en Conquistadores Pentecostales:', url: enlace }).catch(() => {});

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-6">
      <h1 className="sr-only">Ajustes</h1>

      <section className={tarjeta} aria-labelledby="cuenta">
        <h2 id="cuenta" className="text-lg font-bold">Mi cuenta</h2>
        <dl className="mt-3 space-y-3">
          {[['Nombre', usuario?.nombre_completo], ['Correo', session?.user.email], ['Rol', usuario && etiquetaRol(usuario.rol, usuario.es_superadmin)]].map(([label, valor]) => (
            <div key={label} className="sm:grid sm:grid-cols-[140px_1fr]">
              <dt className="text-sm sm:text-base text-slate-600">{label}</dt>
              <dd className="font-medium break-words">{valor || 'Sin dato'}</dd>
            </div>
          ))}
        </dl>
      </section>

      <TarjetaNotificaciones className={tarjeta} />

      <section className={tarjeta} aria-labelledby="enlace">
        <h2 id="enlace" className="text-lg font-bold">Enlace de registro</h2>
        <p className="mt-1 text-slate-600">Compártelo para que cada joven llene sus datos.</p>
        <p className="mt-3 px-4 py-3 rounded-xl bg-slate-100 break-all select-all">{enlace}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {typeof navigator !== 'undefined' && 'share' in navigator && <Button onClick={compartir} className={`${boton} bg-blue-600 hover:bg-blue-700`}><Share2 aria-hidden /> Compartir</Button>}
          <Button variant="outline" onClick={copiar} className={boton}><Copy aria-hidden /> Copiar</Button>
        </div>
      </section>

      {!instalada && (
        <section className={tarjeta} aria-labelledby="instalar">
          <h2 id="instalar" className="text-lg font-bold">Instalar la app</h2>
          {instalar ? (
            <>
              <p className="mt-1 text-slate-600">Ábrela desde la pantalla de inicio, como cualquier otra app.</p>
              <Button onClick={instalar} className={`mt-4 ${boton} bg-blue-600 hover:bg-blue-700`}><Download aria-hidden /> Instalar</Button>
            </>
          ) : (
            <p className="mt-1 text-slate-700">
              {esIOS
                ? 'Abre esta página en Safari, toca el botón Compartir y elige “Agregar a inicio”.'
                : 'Abre el menú de tu navegador y elige “Instalar app” o “Agregar a la pantalla principal”.'}
            </p>
          )}
        </section>
      )}

      <section className={tarjeta} aria-labelledby="contrasena">
        <h2 id="contrasena" className="text-lg font-bold mb-4">Cambiar contraseña</h2>
        <NuevaContrasenaForm
          clases={{ campo: 'h-12 rounded-xl text-base md:text-base', boton: `${boton} w-full sm:w-auto bg-blue-600 hover:bg-blue-700`, error: 'text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3' }}
          onLista={() => toast.success('Contraseña guardada')}
        />
      </section>

      <Button variant="outline" onClick={cerrarSesion} className={`${boton} w-full text-rose-700 hover:bg-rose-50 hover:text-rose-800`}><LogOut aria-hidden /> Cerrar sesión</Button>
    </div>
  );
}
