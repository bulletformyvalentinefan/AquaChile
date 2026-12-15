// Detalle de una solicitud: datos, responsable, observaciones y cambio de estado (RF06, RF08).
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiSolicitudes } from '../api/solicitudes';
import { apiUsuarios } from '../api/usuarios';
import { useAsistenteContexto } from '../components/asistente/AsistenteContexto';
import { EvaluacionSeccion } from '../components/EvaluacionSeccion';
import { NotasSeccion } from '../components/NotasSeccion';
import { Alert, Button, Card, EstadoChip, Field, PageHeader, Select, Textarea } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { ESTADOS_SOLICITUD } from '../lib/catalogos';
import type { EstadoSolicitud, Solicitud } from '../lib/types';
import { useCarga } from '../lib/useCarga';

function Dato({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted uppercase tracking-wide">{label}</dt>
      <dd className="mt-0.5">{children || '—'}</dd>
    </div>
  );
}

// El cierre ocurre al completar la evaluacion, no mediante un cambio manual.
function siguientes(estado: EstadoSolicitud): EstadoSolicitud[] {
  if (estado === 'Pendiente') return ['En proceso'];
  if (estado === 'En proceso') return ['Pendiente'];
  return [];
}

export function SolicitudDetallePage() {
  const { id = '' } = useParams();
  const { datos: s, setDatos, cargando, error, recargar } = useCarga(() => apiSolicitudes.obtener(id), [id]);
  const { setContexto } = useAsistenteContexto();

  // Salmi solo recibe el id; el backend resuelve y autoriza el perfil.
  useEffect(() => {
    if (!s) return;
    setContexto({
      solicitudId: s.id,
      etiqueta: s.candidatoNombre,
      detalles: [
        { etiqueta: 'Cargo', valor: s.cargo },
        { etiqueta: 'Familia', valor: s.familia },
        { etiqueta: 'Estado', valor: s.estado },
        { etiqueta: 'Responsable', valor: s.responsableNombre ?? 'Sin asignar' },
        ...(s.observaciones ? [{ etiqueta: 'Observaciones', valor: s.observaciones }] : []),
      ],
    });
    return () => setContexto({});
  }, [s?.id, s?.candidatoNombre, s?.cargo, s?.familia, s?.estado, s?.responsableNombre, s?.observaciones, setContexto]);

  if (cargando) return <p>Cargando…</p>;
  if (error || !s)
    return (
      <Alert tone="err">
        {error ?? 'No existe la solicitud'}.{' '}
        <Link to="/solicitudes" className="underline">
          Volver a solicitudes
        </Link>
      </Alert>
    );

  return (
    <>
      <PageHeader title={s.candidatoNombre} subtitle={`${s.cargo} · ${s.familia}`} actions={<EstadoChip estado={s.estado} />} />
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <dl className="grid gap-4 sm:grid-cols-2 text-[13px]">
            <Dato label="Candidato">{s.candidatoNombre}</Dato>
            <Dato label="Fecha de solicitud">{s.fechaSolicitud}</Dato>
            <Dato label="Cargo">{s.cargo}</Dato>
            <Dato label="Familia de cargo">{s.familia}</Dato>
            <Dato label="Responsable">{s.responsableNombre ?? 'Sin asignar'}</Dato>
            <Dato label="Última actualización">{new Date(s.actualizadoEn).toLocaleString('es-CL')}</Dato>
            <div className="sm:col-span-2">
              <Dato label="Observaciones">{s.observaciones}</Dato>
            </div>
          </dl>
        </Card>
        <PanelGestion key={s.actualizadoEn} solicitud={s} onCambio={setDatos} />
        <div className="lg:col-span-2">
          <EvaluacionSeccion solicitud={s} onCambio={recargar} />
        </div>
        <div className="lg:col-span-2">
          <NotasSeccion solicitudId={s.id} />
        </div>
      </div>
    </>
  );
}

function PanelGestion({ solicitud: s, onCambio }: { solicitud: Solicitud; onCambio: (s: Solicitud) => void }) {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const { datos: responsables } = useCarga(() => apiUsuarios.listar('evaluador'), []);
  const [responsableId, setResponsableId] = useState(s.responsableId ?? '');
  const [observaciones, setObservaciones] = useState(s.observaciones);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const editable = s.estado !== 'Finalizada' && puede(rol, 'editarSolicitud');
  const huboCambios = responsableId !== (s.responsableId ?? '') || observaciones !== s.observaciones;
  const paso = ESTADOS_SOLICITUD.indexOf(s.estado);

  async function ejecutar(accion: () => Promise<Solicitud>) {
    setGuardando(true);
    setError(null);
    try {
      onCambio(await accion());
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card>
      <h2 className="font-semibold mb-3">Gestión</h2>
      <ol className="flex flex-col gap-1.5 text-[13px] mb-5">
        {ESTADOS_SOLICITUD.map((e, i) => (
          <li key={e} className={i <= paso ? 'text-ink font-medium' : 'text-muted2'}>
            {i < paso ? '✓' : i === paso ? '●' : '○'} {e}
          </li>
        ))}
      </ol>
      {error && <Alert tone="err">{error}</Alert>}
      {s.estado === 'En proceso' && (
        <p className="text-[13px] text-muted mb-4">Para finalizar la solicitud, guarda su evaluación como Completada.</p>
      )}

      {puede(rol, 'cambiarEstado') && siguientes(s.estado).length > 0 && (
        <div className="flex flex-wrap gap-2 mb-5">
          {siguientes(s.estado).map((estado) => (
            <Button
              key={estado}
              sm
              variant={estado === 'Pendiente' ? 'ghost' : 'solid'}
              disabled={guardando}
              onClick={() => void ejecutar(() => apiSolicitudes.cambiarEstado(s.id, estado))}
            >
              {estado === 'Pendiente' ? 'Volver a Pendiente' : `Marcar ${estado.toLowerCase()}`}
            </Button>
          ))}
        </div>
      )}

      {editable && (
        <div className="flex flex-col gap-3 pt-4 border-t border-line">
          <Field label="Responsable" htmlFor="responsable">
            <Select id="responsable" value={responsableId} onChange={(e) => setResponsableId(e.target.value)}>
              <option value="" disabled={s.estado === 'En proceso'}>Sin asignar</option>
              {s.responsableId && !responsables?.some((u) => u.id === s.responsableId) &&
                <option value={s.responsableId}>{s.responsableNombre ?? 'Responsable actual'}</option>}
              {responsables?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </Select>
            {s.estado === 'En proceso' && <p className="text-xs text-muted">Una solicitud en proceso debe conservar un responsable.</p>}
          </Field>
          <Field label="Observaciones" htmlFor="obs">
            <Textarea id="obs" rows={3} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} />
          </Field>
          <Button
            disabled={!huboCambios || guardando || (s.estado === 'En proceso' && !responsableId)}
            onClick={() => void ejecutar(() => apiSolicitudes.actualizar(s.id, { responsableId: responsableId || null, observaciones: observaciones.trim() }))}
          >
            Guardar cambios
          </Button>
        </div>
      )}
    </Card>
  );
}
