// Detalle de una solicitud: datos del formulario + avance de estado y cierre del informe.
import { useState, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CarpetaCandidato } from '../components/CarpetaCandidato';
import { Alert, Button, Card, EstadoChip, Field, Input, PageHeader, Select } from '../components/ui';
import { CATEGORIAS, ESTADOS } from '../lib/constants';
import { useSolicitudes } from '../lib/SolicitudesContext';
import { hoyIso } from '../lib/solicitudes';
import type { Categoria, Solicitud } from '../lib/types';

function Dato({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted uppercase tracking-wide">{label}</dt>
      <dd className="mt-0.5">{children || '—'}</dd>
    </div>
  );
}

export function DetallePage() {
  const { id } = useParams();
  const { state } = useLocation() as { state: { erroresCarpeta?: string[] } | null };
  const { solicitudes, cargando } = useSolicitudes();
  const s = solicitudes.find((x) => x.id === id);

  if (cargando) return <p>Cargando…</p>;
  if (!s)
    return (
      <Alert tone="err">
        No existe la solicitud. <Link to="/bandeja" className="underline">Volver a la bandeja</Link>
      </Alert>
    );

  return (
    <>
      <PageHeader title={s.candidato} subtitle={`${s.cargo} · ${s.familia}`} actions={<EstadoChip estado={s.estado} />} />
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <dl className="grid gap-4 sm:grid-cols-2 text-[13px]">
            <Dato label="Reclutador">{s.reclutador}</Dato>
            <Dato label="Origen">{s.origen}{s.esReferido ? ' · referido' : ''}</Dato>
            <Dato label="Ubicación">{s.ubicacion}</Dato>
            <Dato label="CECO">{s.ceco}</Dato>
            <Dato label="Requiere referencias">{s.requiereReferencias ? 'Sí' : 'No'}</Dato>
            <Dato label="Recibida">{s.creadaEn.slice(0, 10)}</Dato>
            <div className="sm:col-span-2">
              <Dato label="Aspectos a indagar">{s.aspectos}</Dato>
            </div>
          </dl>
        </Card>
        <PanelEstado key={s.id + s.estado} solicitud={s} />
        <div className="lg:col-span-2">
          <CarpetaCandidato solicitud={s} erroresIniciales={state?.erroresCarpeta} />
        </div>
      </div>
    </>
  );
}

function PanelEstado({ solicitud: s }: { solicitud: Solicitud }) {
  const { actualizar } = useSolicitudes();
  const [fecha, setFecha] = useState(s.fechaEntrevista ?? '');
  const [categoria, setCategoria] = useState<Categoria | ''>(s.categoria ?? '');
  const [error, setError] = useState<string | null>(null);
  const paso = ESTADOS.indexOf(s.estado);

  const guardar = async (cambios: Parameters<typeof actualizar>[1]) => {
    setError(null);
    try {
      await actualizar(s.id, cambios);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo actualizar');
    }
  };

  return (
    <Card>
      <h2 className="font-semibold mb-3">Avance</h2>
      <ol className="flex flex-col gap-1.5 text-[13px] mb-5">
        {ESTADOS.map((e, i) => (
          <li key={e} className={i <= paso ? 'text-ink font-medium' : 'text-muted2'}>
            {i < paso ? '✓' : i === paso ? '●' : '○'} {e}
          </li>
        ))}
      </ol>
      {error && <Alert tone="err">{error}</Alert>}

      {s.estado === 'Evaluación recibida' && (
        <div className="flex flex-col gap-3">
          <Field label="Fecha de entrevista" htmlFor="fecha">
            <Input id="fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </Field>
          <Button disabled={!fecha} onClick={() => guardar({ estado: 'Entrevista agendada', fechaEntrevista: fecha })}>
            Agendar entrevista
          </Button>
        </div>
      )}

      {s.estado === 'Entrevista agendada' && (
        <Button onClick={() => guardar({ estado: 'Entrevista realizada' })}>Marcar entrevista realizada</Button>
      )}

      {s.estado === 'Entrevista realizada' && (
        <div className="flex flex-col gap-3">
          <Field label="Categoría del evaluado" htmlFor="categoria">
            <Select id="categoria" value={categoria} onChange={(e) => setCategoria(e.target.value as Categoria)}>
              <option value="">Selecciona…</option>
              {CATEGORIAS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Button disabled={!categoria} onClick={() => guardar({ estado: 'Informe enviado', categoria: categoria as Categoria, fechaEnvio: hoyIso() })}>
            Registrar envío de informe
          </Button>
        </div>
      )}

      {s.estado === 'Informe enviado' && (
        <p className="text-[13px]">
          Informe enviado el <b>{s.fechaEnvio}</b> · <b>{s.categoria}</b>
        </p>
      )}
    </Card>
  );
}
