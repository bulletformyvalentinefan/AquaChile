export function SalmiAvatar({ size = 40, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      src="/img/pez.svg"
      alt="Salmi, asistente de AquaChile"
      width={size}
      height={size}
      className={`block shrink-0 ${className}`}
      draggable={false}
    />
  );
}
