export default function Inicial({ nombre }: { nombre?: string }) {
  return (
    <span aria-hidden className="h-11 w-11 shrink-0 rounded-xl bg-blue-600 text-white font-bold text-lg flex items-center justify-center">
      {nombre?.trim()[0]?.toUpperCase() ?? '?'}
    </span>
  );
}
