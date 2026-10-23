// Admin: plantilla genérica + auditoría + paleta (ERS §7). Solo rol Admin.
import { Card, Chip } from '../components/ui';
import { COMPETENCIAS_5 } from '../lib/constants';
import { useStore } from '../lib/useStore';

const PALETA = [
  ['#211F1D', 'Ink · negro suavizado'],
  ['#FBFAF8', 'Paper · blanco pastel'],
  ['#ECEAE6', 'Canvas · fondo app'],
  ['#F3F1ED', 'Surface · tiles, KPIs'],
  ['#E4E1DA', 'Line · bordes'],
  ['#716E68', 'Muted · secundario'],
  ['#A8A49C', 'Muted 2 · placeholders'],
];

export function AdminPage() {
  const { state } = useStore();

  return (
    <div>
      <h2 className="text-2xl font-semibold">Administración</h2>
      <p className="text-muted text-sm mt-1 mb-5">Gestión de plantilla genérica + auditoría. Solo rol Admin.</p>

      {/* En celular dejamos la auditoria debajo para no apretar el texto. */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,.8fr)] gap-4 [&>div]:min-w-0 break-words">
        <Card>
          <h3 className="text-base font-semibold">Plantilla genérica “Informe selección”</h3>
          <p className="text-muted text-sm">Un template para las 14 familias (empresa no entrega el archivo). Escala 1-5 + evidencia citada.</p>
          <ol className="list-decimal pl-5 mt-2 space-y-1.5 text-[13px]">
            <li>Datos postulante + cargo + analista + fechas</li>
            <li>5 competencias ({COMPETENCIAS_5.join(' · ')}) con escala 1-5 + cita</li>
            <li>Síntesis / Fortalezas / Brechas / Ajuste ALTO-MEDIO-BAJO</li>
            <li>Categoría final + firma evaluador</li>
          </ol>
        </Card>
        <Card>
          <h3 className="text-base font-semibold mb-2">Auditoría (eventos)</h3>
          <div className="text-[13px] max-h-[300px] overflow-y-auto">
            {state.eventos.length === 0 && <span className="text-muted">Sin eventos registrados aún.</span>}
            {state.eventos.slice(0, 40).map((e, i) => (
              <div key={i} className="py-1.5 border-b border-line">
                <span className="text-muted">{e.t}</span> — {e.texto}
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <h3 className="text-base font-semibold">Paleta del sistema</h3>
        <p className="text-muted text-sm">Monocromo cálido: un solo subtono en toda la escala. Fondo canvas, cards paper.</p>
        <div className="grid gap-2.5 mt-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))' }}>
          {PALETA.map(([hex, desc]) => (
            <div key={hex} className="flex gap-2 items-center text-xs">
              <span className="w-7 h-7 rounded-lg border border-line" style={{ background: hex }} />
              <span><b>{hex}</b><br /><span className="text-muted">{desc}</span></span>
            </div>
          ))}
        </div>
      </Card>

      <div className="mt-4 flex gap-2 flex-wrap">
        <Chip>Sin PII real · fixtures</Chip>
        <Chip>Secretos solo en variables de entorno</Chip>
        <Chip>10/10 specs Jasmine+Karma</Chip>
      </div>
    </div>
  );
}
