const ESCUDO =
  'M256 60 C300 96 356 112 420 116 V252 C420 352 352 420 256 456 C160 420 92 352 92 252 V116 C156 112 212 96 256 60 Z';
const LLAMA =
  'M262 146 C272 196 334 226 334 298 C334 346 300 378 256 378 C212 378 178 346 178 300 C178 266 196 244 210 226 C214 250 224 262 238 266 C232 220 240 176 262 146 Z';

/** Logo de la app: escudo blanco con llama dorada. Va siempre sobre un fondo oscuro. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="60 40 392 436" aria-hidden focusable="false">
      <path d={ESCUDO} fill="none" stroke="#FFFFFF" strokeWidth={30} strokeLinejoin="round" />
      <path d={LLAMA} fill="#F5A623" />
    </svg>
  );
}
