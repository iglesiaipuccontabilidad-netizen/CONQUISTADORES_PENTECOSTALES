"use client";

import Link from "next/link";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";

const WORDMARK_LINE_2 = "PENTECOSTALES";

function Acciones() {
  const boton = "h-13 md:h-12 px-6 rounded-xl text-base font-bold";
  return (
    <>
      <Button asChild className={`${boton} bg-[#F5A623] hover:bg-[#ffb63f] text-[#1A1A1A]`}>
        <Link href="/registro">Registrar joven</Link>
      </Button>
      <Button asChild className={`${boton} bg-white/15 hover:bg-white/25 text-white border border-white/40 backdrop-blur-md`}>
        <Link href="/login">Entrar como líder</Link>
      </Button>
    </>
  );
}

export default function Home() {
  const reduceMotion = useReducedMotion();

  return (
    <main className="min-h-dvh bg-[#1A1A1A] relative overflow-hidden font-sans flex flex-col">
      {/* Animated Background Elements - visible on mobile below the contained photo */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={reduceMotion ? undefined : {
            scale: [1, 1.2, 1],
            opacity: [0.3, 0.5, 0.3],
            x: [0, 50, 0],
            y: [0, 30, 0],
          }}
          transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
          className="absolute -top-24 -left-24 w-96 h-96 bg-[#00338D] blur-[100px] rounded-full opacity-30"
        />
        <motion.div
          animate={reduceMotion ? undefined : {
            scale: [1, 1.3, 1],
            opacity: [0.2, 0.4, 0.2],
            x: [0, -40, 0],
            y: [0, -50, 0],
          }}
          transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
          className="absolute top-1/2 -right-24 w-[500px] h-[500px] bg-[#009FDA] blur-[120px] rounded-full opacity-20"
        />
      </div>

      {/* md+: the photo covers the whole frame as a background. */}
      <div
        className="hidden md:block absolute inset-0 bg-no-repeat bg-cover bg-center"
        style={{
          backgroundImage: "url('/ComiteCP2026.webp')",
        }}
      />

      {/* Directional scrims: contrast only where text sits, so the faces in the
          middle of the photo stay legible instead of being flattened by a global veil. */}
      <div className="absolute inset-x-0 top-0 h-28 sm:h-32 md:h-40 bg-gradient-to-b from-black/75 via-black/25 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-[60%] sm:h-[55%] bg-gradient-to-t from-black/90 via-black/55 to-transparent" />

      {/* Top Navigation Bar */}
      <div className="absolute inset-x-0 top-0 z-20 flex flex-col items-start gap-3 px-4 py-4 w-full sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-6 md:relative md:inset-auto">
        {/* Badge - Left */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center px-3 py-1 rounded-full border border-white/10 bg-white/5 backdrop-blur-md text-[#F5A623] text-xs sm:text-sm font-medium"
        >
          <span className="relative flex h-1.5 w-1.5 mr-2">
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#F5A623]"></span>
          </span>
          Gestión Unánimes 2026
        </motion.div>

        {/* md+: los botones van arriba, a la derecha */}
        <div className="hidden md:flex gap-3"><Acciones /></div>
      </div>

      {/* Mobile: the photo sits in the flow so it sets its own height and the
          wordmark always starts right below it — no viewport-unit guesswork. */}
      <Image
        src="/ComiteCP2026.webp"
        alt="Comité de Conquistadores Pentecostales 2026"
        width={4160}
        height={3120}
        priority
        className="md:hidden relative z-0 w-full h-auto shrink-0"
      />

      {/* md+: takes up the slack so the wordmark rides the bottom of the frame. */}
      <div className="hidden md:block relative z-10 md:flex-1" />

      {/* Mobile: centred in the band left below the photo. md+: sits at the
          bottom of the frame as before, since the spacer takes the slack. */}
      <div className="relative z-10 flex flex-1 flex-col justify-center px-4 sm:px-8 w-full md:block md:flex-none">
        {/* Wordmark lockup: line 2 distributes its letters to match the measured
            width of line 1, so both words read as one block at any viewport. */}
        <motion.h1
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          aria-label="Conquistadores Pentecostales"
          className="w-fit text-[clamp(1.5rem,9vw,9rem)] md:text-[clamp(2rem,8.5vw,9rem)] font-black tracking-tighter leading-[0.85] uppercase [text-shadow:0_2px_24px_rgba(0,0,0,0.55)]"
        >
          <span aria-hidden="true" className="block text-white">
            CONQUISTADORES
          </span>
          <span aria-hidden="true" className="flex justify-between text-[#F5A623]">
            {WORDMARK_LINE_2.split("").map((letter, index) => (
              <span key={`${letter}-${index}`}>{letter}</span>
            ))}
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.5 }}
          className="mt-3 sm:mt-4 max-w-sm sm:max-w-md text-sm sm:text-base text-white/80 leading-relaxed [text-shadow:0_1px_12px_rgba(0,0,0,0.6)]"
        >
          Registro y acompañamiento de la juventud de la congregación.
        </motion.p>

        {/* Celular: botones abajo, al alcance del pulgar y sin tapar la foto */}
        <div className="md:hidden mt-6 grid gap-3 sm:grid-cols-2"><Acciones /></div>
      </div>

      {/* Footer stays pinned to the bottom edge rather than floating with the
          centred block on mobile. */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.2 }}
        className="relative z-10 shrink-0 mx-4 sm:mx-8 mt-4 sm:mt-5 md:mt-6 pt-3 sm:pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:pb-8 border-t border-white/10 text-center"
      >
        <p className="text-white/70 text-xs sm:text-sm">
          © 2026 Conquistadores Pentecostales - Desarrollado para la gloria de Dios
        </p>
      </motion.div>
    </main>
  );
}

