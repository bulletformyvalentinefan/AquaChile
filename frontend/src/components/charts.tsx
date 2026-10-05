// Gráficos SVG livianos (replica PowerBI, ERS RF-MET-01). Sin librerías.
import { METRICAS_755 } from '../lib/constants';

export function Donut({ a, b, c, total }: { a: number; b: number; c: number; total?: number }) {
  const T = Math.max(1, total ?? a + b + c);
  const R = 54;
  const C = 2 * Math.PI * R;
  let off = 0;
  const segs: [number, string][] = [
    [a, '#211F1D'],
    [b, '#716E68'],
    [c, '#D8D5CE'],
  ];
  return (
    <div className="flex gap-7 items-center py-2 flex-wrap">
      <svg width={140} height={140} viewBox="0 0 140 140">
        {segs.map(([v, col], i) => {
          const len = (v / T) * C;
          const el = (
            <circle
              key={i}
              cx={70}
              cy={70}
              r={R}
              fill="none"
              stroke={col}
              strokeWidth={18}
              strokeDasharray={`${len} ${C - len}`}
              strokeDashoffset={-off}
              transform="rotate(-90 70 70)"
            />
          );
          off += len;
          return el;
        })}
        <text x={70} y={66} textAnchor="middle" fontSize={22} fontWeight={600} fill="#211F1D">
          {total ?? T}
        </text>
        <text x={70} y={84} textAnchor="middle" fontSize={11} fill="#716E68">
          evaluados
        </text>
      </svg>
      <div className="text-[13px] flex flex-col gap-1.5">
        <span><i className="inline-block w-2.5 h-2.5 rounded-sm mr-2 bg-ink" />Recomendado · <b>{a}</b> ({Math.round((a / T) * 100)}%)</span>
        <span><i className="inline-block w-2.5 h-2.5 rounded-sm mr-2 bg-muted" />Con observaciones · <b>{b}</b> ({Math.round((b / T) * 100)}%)</span>
        <span><i className="inline-block w-2.5 h-2.5 rounded-sm mr-2 bg-[#D8D5CE]" />No recomendado · <b>{c}</b> ({Math.round((c / T) * 100)}%)</span>
      </div>
    </div>
  );
}

export function TrendChart() {
  const MM = METRICAS_755.meses;
  const VV = METRICAS_755.mensuales;
  const VE = VV.map((v) => Math.round(v * 0.65));
  const VI = VV.map((v, i) => v - VE[i]);
  const W = 640,
    H = 240,
    P = 36;
  const M = Math.max(...VE, ...VI, 1);
  const X = (i: number) => P + (i * (W - 2 * P)) / (MM.length - 1);
  const Y = (v: number) => H - 30 - (v / M) * (H - 70);
  const line = (arr: number[]) => arr.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const area = (arr: number[]) => `${line(arr)} L${X(arr.length - 1).toFixed(1)},${H - 30} L${P},${H - 30} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto mt-2">
      <line x1={P} y1={20} x2={P} y2={H - 30} stroke="#E4E1DA" />
      <line x1={P} y1={H - 30} x2={W - 10} y2={H - 30} stroke="#E4E1DA" />
      {[0, 0.5, 1].map((f, i) => {
        const y = Y(M * f);
        return (
          <g key={i}>
            <line x1={P} y1={y} x2={W - 10} y2={y} stroke="#F3F1ED" />
            <text x={P - 6} y={y + 4} textAnchor="end" fontSize={10} fill="#716E68">{Math.round(M * f)}</text>
          </g>
        );
      })}
      <path d={area(VE)} fill="#211F1D" opacity={0.06} />
      <path d={line(VE)} fill="none" stroke="#211F1D" strokeWidth={2.5} />
      <path d={area(VI)} fill="#A8A49C" opacity={0.15} />
      <path d={line(VI)} fill="none" stroke="#A8A49C" strokeWidth={2} strokeDasharray="5 4" />
      {VE.map((v, i) => (
        <g key={i}>
          <circle cx={X(i)} cy={Y(v)} r={3.5} fill="#211F1D" />
          <text x={X(i)} y={H - 12} textAnchor="middle" fontSize={10} fill="#716E68">{MM[i]}</text>
        </g>
      ))}
    </svg>
  );
}

export function Bars({ items }: { items: { label: string; ext: number; int: number }[] }) {
  return (
    <div>
      {items.map((it) => {
        const t = it.ext + it.int || 1;
        return (
          <div key={it.label} className="my-2.5">
            <div className="flex justify-between text-xs mb-1">
              <span>{it.label}</span>
              <span><b>{t}</b> · ext {it.ext} / int {it.int}</span>
            </div>
            <div className="h-1.5 bg-line rounded-full overflow-hidden flex">
              <div className="bg-ink" style={{ width: `${(it.ext / t) * 100}%` }} />
              <div className="bg-muted2" style={{ width: `${(it.int / t) * 100}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
