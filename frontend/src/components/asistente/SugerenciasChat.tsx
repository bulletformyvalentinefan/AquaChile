// Preguntas sugeridas para arrancar el chat, con entrada escalonada.
export function SugerenciasChat({
  sugerencias,
  onElegir,
  disabled = false,
}: {
  sugerencias: string[];
  onElegir: (s: string) => void;
  disabled?: boolean;
}) {
  if (!sugerencias.length) return null;

  return (
    <div className="flex flex-wrap gap-1.5" aria-label="Preguntas sugeridas">
      {sugerencias.map((sugerencia, i) => (
        <button
          key={`${sugerencia}-${i}`}
          type="button"
          disabled={disabled}
          onClick={() => onElegir(sugerencia)}
          style={{ animationDelay: `${i * 45}ms`, animationFillMode: 'backwards' }}
          className="animate-panel-in rounded-full border border-line bg-paper px-2.5 py-1 text-left text-[11px] text-ink transition hover:-translate-y-px hover:border-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
        >
          {sugerencia}
        </button>
      ))}
    </div>
  );
}
