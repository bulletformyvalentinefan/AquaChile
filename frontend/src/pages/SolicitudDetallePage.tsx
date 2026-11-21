// Detalle de una solicitud: datos, responsable, observaciones y cambio de estado (RF06, RF08).
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiM365 } from '../api/m365';
import { apiNotificaciones } from '../api/notificaciones';
import { apiSolicitudes } from '../api/solicitudes';
import { apiUsuarios } from '../api/usuarios';
import { EvaluacionSeccion } from '../components/EvaluacionSeccion';
import { Alert, Button, Card, CardTitle, Dato, EstadoChip, Empty, Field, PageHeader, Select, Textarea } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { ESTADOS_SOLICITUD } from '../lib/catalogos';
import type { EstadoSolicitud, Solicitud } from '../lib/types';
import { useCarga } from '../lib/useCarga';

// Devuelve los estados a los que se puede pasar desde el estado actual.
// El cierre ocurre al completar la evaluacion, no mediante un cambio manual.
function siguientes(estado: EstadoSolicitud): EstadoSolicitud[] {
  if (estado === 'Pendiente') return ['En proceso'];
  if (estado === 'En proceso') return ['Pendiente'];
  return [];
}

// Detalle de una solicitud: datos, gestión del responsable y sección de evaluación.
export function SolicitudDetallePage() {
  const { id = '' } = useParams();
  const { usuario } = useSesion();
  const { datos: s, setDatos, cargando, error, recargar } = useCarga(() => apiSolicitudes.obtener(id), [id]);
  const { datos: mensajes } = useCarga(() => apiNotificaciones.listar({ solicitudId: id }), [id]);
  const [sincronizando, setSincronizando] = useState(false);
  const [enviandoCorreo, setEnviandoCorreo] = useState(false);
  const [generandoInforme, setGenerandoInforme] = useState(false);
  const [procesandoTranscripcion, setProcesandoTranscripcion] = useState(false);
  const [generandoInformeIA, setGenerandoInformeIA] = useState(false);
  const [avisoSync, setAvisoSync] = useState('');
  const [errorSync, setErrorSync] = useState('');

  async function sincronizar() {
    setSincronizando(true);
    setAvisoSync('');
    setErrorSync('');
    try {
      await apiM365.sincronizarSolicitud(id);
      setAvisoSync('Sincronización en cola. La carpeta de SharePoint se crea en unos segundos.');
    } catch (e) {
      setErrorSync(mensajeError(e));
    } finally {
      setSincronizando(false);
    }
  }

  async function enviarCorreo() {
    setEnviandoCorreo(true);
    setAvisoSync('');
    setErrorSync('');
    try {
      await apiM365.enviarCorreoSolicitud(id);
      setAvisoSync('Correo en cola. Se enviará en unos segundos.');
    } catch (e) {
      setErrorSync(mensajeError(e));
    } finally {
      setEnviandoCorreo(false);
    }
  }

  async function generarInforme() {
    setGenerandoInforme(true);
    setAvisoSync('');
    setErrorSync('');
    try {
      const documento = await apiM365.generarInforme(id);
      setAvisoSync(`Informe generado: ${documento.nombreOriginal}`);
    } catch (e) {
      setErrorSync(mensajeError(e));
    } finally {
      setGenerandoInforme(false);
    }
  }

  async function procesarTranscripcion() {
    setProcesandoTranscripcion(true);
    setAvisoSync('');
    setErrorSync('');
    try {
      const resultado = await apiM365.procesarTranscripcion(id);
      setAvisoSync(
        resultado.estado === 'disponible'
          ? 'Transcripción descargada y guardada en SharePoint.'
          : 'La transcripción aún no está disponible. Intenta más tarde.',
      );
    } catch (e) {
      setErrorSync(mensajeError(e));
    } finally {
      setProcesandoTranscripcion(false);
    }
  }

  async function generarInformeIA() {
    setGenerandoInformeIA(true);
    setAvisoSync('');
    setErrorSync('');
    try {
      const documento = await apiM365.generarInformeIA(id);
      setAvisoSync(`Informe IA generado: ${documento.nombreOriginal}`);
      await recargar();
    } catch (e) {
      setErrorSync(mensajeError(e));
    } finally {
      setGenerandoInformeIA(false);
    }
  }

  if (cargando) return <Empty>Cargando…</Empty>;
  if (error || !s)
    return (
      <Alert tone="err">
        {error ?? 'No existe la solicitud'}.{' '}
        <Link to="/solicitudes" className="underline">
          Volver a solicitudes
        </Link>
      </Alert>
    );

  const puedeVerM365 = usuario ? puede(usuario.rol, 'verM365') : false;

  return (
    <>
      <PageHeader
        title={s.candidatoNombre}
        subtitle={`${s.cargo} · ${s.familia}`}
        actions={
          <div className="flex items-center gap-2">
            {puedeVerM365 && (
              <Button variant="ghost" onClick={sincronizar} disabled={sincronizando}>
                {sincronizando ? 'Sincronizando…' : 'Sincronizar SharePoint'}
              </Button>
            )}
            {puedeVerM365 && (
              <Button variant="ghost" onClick={enviarCorreo} disabled={enviandoCorreo}>
                {enviandoCorreo ? 'Enviando…' : 'Enviar correo'}
              </Button>
            )}
            {puedeVerM365 && (
              <Button variant="ghost" onClick={generarInforme} disabled={generandoInforme}>
                {generandoInforme ? 'Generando…' : 'Generar informe'}
              </Button>
            )}
            {puedeVerM365 && s.teamsMeetingId && (
              <Button variant="ghost" onClick={procesarTranscripcion} disabled={procesandoTranscripcion}>
                {procesandoTranscripcion ? 'Procesando…' : 'Procesar transcripción'}
              </Button>
            )}
            {puedeVerM365 && s.transcriptStatus === 'disponible' && (
              <Button variant="ghost" onClick={generarInformeIA} disabled={generandoInformeIA}>
                {generandoInformeIA ? 'Generando IA…' : 'Generar informe IA'}
              </Button>
            )}
            <Link
              to={`/archivos/${s.id}`}
              className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-[10px] border-[1.5px] border-ink bg-paper px-3 text-[12px] font-medium text-ink transition hover:bg-surface"
            >
              Abrir Carpeta
            </Link>
            <Link
              to={`/asistente?solicitud=${s.id}`}
              className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-[10px] border-[1.5px] border-ink bg-paper px-3 text-[12px] font-medium text-ink transition hover:bg-surface"
            >
              Abrir En Salmi
            </Link>
            <EstadoChip estado={s.estado} />
          </div>
        }
      />
      {avisoSync && <p role="status" className="mb-4 text-[13px] text-muted">{avisoSync}</p>}
      {errorSync && <Alert tone="err">{errorSync}</Alert>}
      {s.sharepointFolderUrl && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-[13px]">
          <span className="material-symbols-rounded text-[18px] text-muted" aria-hidden>folder</span>
          <a href={s.sharepointFolderUrl} target="_blank" rel="noreferrer" className="font-medium text-ink underline underline-offset-4">
            Abrir carpeta en SharePoint
          </a>
          <span className="text-[12px] text-muted">Estado de sync: {s.syncEstado}</span>
        </div>
      )}
      {s.joinWebUrl && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-[13px]">
          <span className="material-symbols-rounded text-[18px] text-muted" aria-hidden>videocam</span>
          <a href={s.joinWebUrl} target="_blank" rel="noreferrer" className="font-medium text-ink underline underline-offset-4">
            Unirse a la reunión de Teams
          </a>
          <span className="text-[12px] text-muted">
            {s.fechaEntrevista} {s.horaEntrevista ?? ''} · Transcripción: {s.transcriptStatus}
          </span>
        </div>
      )}
      {s.calendarEventUrl && !s.joinWebUrl && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-[13px]">
          <span className="material-symbols-rounded text-[18px] text-muted" aria-hidden>event</span>
          <a href={s.calendarEventUrl} target="_blank" rel="noreferrer" className="font-medium text-ink underline underline-offset-4">
            Abrir evento en Google Calendar
          </a>
          <span className="text-[12px] text-muted">{s.fechaEntrevista} {s.horaEntrevista ?? ''} · {s.calendarioTipo}</span>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardTitle title="Datos De La Solicitud" description="Información registrada al crear el caso." />
          <dl className="grid gap-4 sm:grid-cols-2 text-[13px]">
            <Dato label="Candidato">{s.candidatoNombre}</Dato>
            <Dato label="Fecha De Solicitud">{s.fechaSolicitud}</Dato>
            <Dato label="Cargo">{s.cargo}</Dato>
            <Dato label="Familia De Cargo">{s.familia}</Dato>
            <Dato label="Responsable">{s.responsableNombre ?? 'Sin asignar'}</Dato>
            <Dato label="Última Actualización">{new Date(s.actualizadoEn).toLocaleString('es-CL')}</Dato>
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
          <Card>
            <CardTitle title="Comunicaciones" description="Correos encolados para esta solicitud." />
            {!mensajes?.length ? (
              <Empty>Sin mensajes.</Empty>
            ) : (
              <div className="space-y-2 text-[13px]">
                {mensajes.map((m) => (
                  <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-3">
                    <span>{m.asunto}</span>
                    <span className="text-muted">{m.estado} · {m.destinatario}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

// Panel lateral para cambiar de etapa, asignar responsable y editar observaciones.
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

  // Ejecuta la acción contra la API y guarda la solicitud actualizada.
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
      <CardTitle title="Gestión" description="Avance de la evaluación en tres etapas." />
      <ol className="mb-5 flex flex-col gap-2 text-[13px]">
        {ESTADOS_SOLICITUD.map((e, i) => (
          <li key={e} className={`flex items-center gap-2.5 ${i <= paso ? 'text-ink' : 'text-muted2'}`}>
            <span
              className={`grid h-5 w-5 flex-shrink-0 place-items-center rounded-full border text-[10px] ${
                i <= paso ? 'border-ink bg-ink text-paper' : 'border-line bg-paper'
              }`}
              aria-hidden
            >
              {i < paso ? <span className="material-symbols-rounded text-[12px]">check</span> : i + 1}
            </span>
            <span className={i === paso ? 'font-semibold' : 'font-medium'}>{e}</span>
            {i === paso && <span className="ml-auto text-[11px] font-medium text-muted">Actual</span>}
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
            Guardar Cambios
          </Button>
        </div>
      )}
    </Card>
  );
}
