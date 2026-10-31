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
      <circle cx="32" cy="32" r="32" fill="#f5dcc8" />
      <path
        d="M12 34c0-8 8-14 18-14 8 0 14 4 18 10l5-7 2 11-2 11-5-7c-4 6-10 10-18 10-10 0-18-6-18-14Z"
        fill="#f8d6cc"
        stroke="#000"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="30" r="2.4" fill="#000" />
      <path d="M8 34c4-2 7-2 10 0-3 2-6 2-10 0Z" fill="#d6f0e0" stroke="#000" strokeWidth="1.5" />
      <path d="M45 42c3 3 5 5 4 9" stroke="#000" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}
