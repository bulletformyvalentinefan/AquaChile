export function SalmiAvatar({ size = 40, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="Salmi, asistente de AquaChile"
      className={className}
    >
      <circle cx="32" cy="32" r="32" fill="#0b0b0b" />
      <path d="M23 33 9 22c2 6 2 16 0 22Z" fill="#fcf9ee" />
      <path
        d="M22 33c0-8 7-14 16-14s15 6 17 14c-2 8-8 14-17 14s-16-6-16-14Z"
        fill="#fcf9ee"
      />
      <path d="M32 20c2-6 8-7 11-3-4 0-7 2-9 5Z" fill="#fcf9ee" />
      <path d="M33 46c2 5 7 6 10 3-4 0-7-2-8-5Z" fill="#fcf9ee" />
      <circle cx="47" cy="30" r="2.2" fill="#0b0b0b" />
      <path
        d="M39 26c-2 4-2 10 0 14"
        stroke="#0b0b0b"
        strokeWidth="1.4"
        fill="none"
        opacity=".5"
        strokeLinecap="round"
      />
      <path
        d="M13 53c7-4 14-4 21 0s14 4 20-1"
        stroke="#a9dfbe"
        strokeWidth="2.6"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
