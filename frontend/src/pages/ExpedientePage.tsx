import { Link, useParams } from 'react-router-dom';
import { apiExpediente } from '../api/expediente';
import { Alert, Card, CardTitle, Chip, Dato, Empty, LinkButton, PageHeader, toneEstado } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { useCarga } from '../lib/useCarga';

function fecha(valor: string | null | undefined) {
  if (!valor) return '—';
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium' }).format(d);
}

export function ExpedientePage() {
  const { id = '' } = useParams();
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const { datos: e, cargando, error, recargar } = useCarga(() => apiExpediente.obtener(id), [id]);

  if (cargando) return <Empty>Cargando expediente…</Empty>;
  if (error || !e) return <Alert tone="err">{error ?? 'Candidato no encontrado'} <button className="underline" onClick={() => void recargar()}>Reintentar</button></Alert>;

  return (
    <>
      <PageHeader
        title={e.candidato.nombre}
        subtitle={`${e.candidato.cargo} · ${e.candidato.familia}`}
        actions={puede(rol, 'editarCandidato') ? <LinkButton to={`/candidatos/${e.candidato.id}/editar`}>Editar ficha</LinkButton> : undefined}
      />
      <Card className="mb-4">
        <CardTitle title="Próxima acción" description="Resumen del proceso más reciente." />
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="exito">{e.proximaAccion}</Chip>
          <span className="text-[13px] text-muted">{e.solicitudes.length} procesos · {e.documentos.length} documentos</span>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Dato label="Correo">{e.candidato.correo}</Dato>
          <Dato label="Teléfono">{e.candidato.telefono}</Dato>
          <Dato label="Responsable">{e.solicitudes[0]?.responsableNombre ?? 'Sin asignar'}</Dato>
          <Dato label="Registrado">{fecha(e.candidato.creadoEn)}</Dato>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardTitle title="Procesos" description="Solicitudes de evaluación del candidato." />
          {!e.solicitudes.length ? <Empty>Sin procesos.</Empty> : (
            <div className="space-y-3">
              {e.solicitudes.map((s) => (
                <div key={s.id} className="rounded-lg border border-line p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link to={`/solicitudes/${s.id}`} className="font-medium underline">{s.cargo}</Link>
                    <Chip tone={toneEstado(s.estado)}>{s.estado}</Chip>
                  </div>
                  <p className="mt-1 text-[12px] text-muted">{s.etapaPlanner} · Responsable: {s.responsableNombre ?? 'Sin asignar'} · Entrevista: {s.fechaEntrevista ?? 'Por agendar'}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardTitle title="Postulaciones" description="Envíos desde el portal público." />
          {!e.postulaciones.length ? <Empty>Sin postulaciones.</Empty> : (
            <div className="space-y-2">
              {e.postulaciones.map((p) => (
                <div key={p.id} className="rounded-lg border border-line p-3 text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <span>{p.requisicionTitulo ?? p.cargo}</span>
                    <Chip tone={toneEstado(p.estado)}>{p.estado}</Chip>
                  </div>
                  <p className="mt-1 text-[12px] text-muted">{fecha(p.creadoEn)} · {p.fuente}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardTitle title="Documentos" description="Metadatos; el archivo vive en SharePoint." />
          {!e.documentos.length ? <Empty>Sin documentos.</Empty> : (
            <ul className="space-y-2 text-[13px]">
              {e.documentos.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 border-b border-line pb-2 last:border-0">
                  <span>{d.nombreOriginal} <span className="text-muted">· {d.tipo}</span></span>
                  {d.url ? <a className="underline" href={d.url} target="_blank" rel="noreferrer">Abrir</a> : <span className="text-muted">—</span>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardTitle title="Timeline" description="Eventos auditados del expediente." />
          {!e.timeline.length ? <Empty>Sin eventos.</Empty> : (
            <ol className="space-y-2 text-[13px]">
              {e.timeline.map((ev) => (
                <li key={ev.id} className="border-b border-line pb-2 last:border-0">
                  <span className="font-medium">{ev.accion}</span>
                  <span className="text-muted"> · {ev.actorNombre ?? ev.actorRol ?? 'Sistema'} · {fecha(ev.creadoEn)}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardTitle title="Comunicaciones" description="Correos encolados y enviados." />
          {!e.mensajes.length ? <Empty>Sin mensajes.</Empty> : (
            <div className="space-y-2 text-[13px]">
              {e.mensajes.map((m) => (
                <div key={m.id} className="rounded-lg border border-line p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{m.asunto}</span>
                    <Chip tone={toneEstado(m.estado)}>{m.estado}</Chip>
                  </div>
                  <p className="text-[12px] text-muted">{m.destinatario} · {fecha(m.creadoEn)}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
