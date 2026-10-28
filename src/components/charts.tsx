// Gráficos SVG livianos, sin librerías (réplica del PowerBI actual).

export interface Segmento {
  label: string;
  valor: number;
  color: string;
}

export function Donut({ segmentos, etiqueta = 'evaluados' }: { segmentos: Segmento[]; etiqueta?: string }) {
  const total = segmentos.reduce((a, s) => a + s.valor, 0);
  const R = 54;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="flex gap-7 items-center py-2 flex-wrap">
      <svg width={140} height={140} viewBox="0 0 140 140" role="img" aria-label={`${total} ${etiqueta}`}>
        <circle cx={70} cy={70} r={R} fill="none" stroke="#E4E1DA" strokeWidth={18} />
        {segmentos.map((s) => {
          const len = total ? (s.valor / total) * C : 0;
          const el = (
            <circle
              key={s.label}
              cx={70}
              cy={70}
              r={R}
              fill="none"
              stroke={s.color}
              strokeWidth={18}
              strokeDasharray={`${len} ${C - len}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 70 70)"
            />
          );
          offset += len;
          return el;
        })}
        <text x={70} y={68} textAnchor="middle" fontSize={22} fontWeight={600} fill="#211F1D">
          {total}
        </text>
        <text x={70} y={86} textAnchor="middle" fontSize={11} fill="#716E68">
          {etiqueta}
        </text>
      </svg>
      <ul className="text-[13px] flex flex-col gap-1.5">
        {segmentos.map((s) => (
          <li key={s.label}>
            <i className="inline-block w-2.5 h-2.5 rounded-sm mr-2" style={{ background: s.color }} />
            {s.label} · <b>{s.valor}</b> ({total ? Math.round((s.valor / total) * 100) : 0}%)
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Barras({ items }: { items: { label: string; externos: number; internos: number }[] }) {
  return (
    <div>
      {items.map((it) => {
        const t = it.externos + it.internos || 1;
        return (
          <div key={it.label} className="my-2.5">
            <div className="flex justify-between text-xs mb-1 gap-2">
              <span>{it.label}</span>
              <span>
                <b>{it.externos + it.internos}</b> · ext {it.externos} / int {it.internos}
              </span>
            </div>
            <div className="h-1.5 bg-line rounded-full overflow-hidden flex">
              <div className="bg-ink" style={{ width: `${(it.externos / t) * 100}%` }} />
              <div className="bg-muted2" style={{ width: `${(it.internos / t) * 100}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
