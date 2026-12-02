import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiS1 } from '../api/s1';
import { Alert, Button, Card, CardTitle, Chip, Dato, Empty, LinkButton, PageHeader, capitalizar, toneEstado } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { useCarga } from '../lib/useCarga';

const ACCIONES: Record<string, { accion: 'enviar' | 'aprobar' | 'rechazar' | 'publicar' | 'cerrar' | 'cancelar'; label: string }[]> = {
  borrador: [{ accion: 'enviar', label: 'Enviar a aprobación' }, { accion: 'cancelar', label: 'Cancelar' }],
  pendiente: [{ accion: 'aprobar', label: 'Aprobar' }, { accion: 'rechazar', label: 'Rechazar' }, { accion: 'cancelar', label: 'Cancelar' }],
  aprobada: [{ accion: 'publicar', label: 'Publicar' }, { accion: 'cerrar', label: 'Cerrar' }, { accion: 'cancelar', label: 'Cancelar' }],
  publicada: [{ accion: 'cerrar', label: 'Cerrar' }, { accion: 'cancelar', label: 'Cancelar' }],
};

export function RequisicionDetallePage() {
  const { id = '' } = useParams();
  const { usuario } = useSesion();
  const puedeAccionar = usuario ? puede(usuario.rol, 'accionRequisicion') : false;
  const { datos: r, cargando, error, recargar } = useCarga(() => apiS1.requisiciones.obtener(id), [id]);
  const [accionError, setAccionError] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function ejecutar(accion: 'enviar' | 'aprobar' | 'rechazar' | 'publicar' | 'cerrar' | 'cancelar') {
    const comentario = accion === 'rechazar' ? window.prompt('Motivo del rechazo') ?? '' : '';
    if (accion === 'rechazar' && !comentario.trim()) return;
    setGuardando(true);
    setAccionError('');
    try {
      await apiS1.requisiciones.accion(id, accion, comentario);
      await recargar();
    } catch (e) {
      setAccionError(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) return <Empty>Cargando…</Empty>;
  if (error || !r) return <Alert tone="err">{error ?? 'Vacante no encontrada'}</Alert>;
  const puedeEnviar = usuario?.rol === 'jefatura' && r.estado === 'borrador' && r.solicitanteId === usuario.id;

  return (
    <>
      <PageHeader
        title={r.titulo}
        subtitle={`${r.codigo} · ${r.cargo} · ${r.familia}`}
        actions={<LinkButton to="/requisiciones">Volver</LinkButton>}
      />
      {accionError && <Alert tone="err">{accionError}</Alert>}
      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardTitle title="Datos de la vacante" actions={<Chip tone={toneEstado(r.estado)}>{capitalizar(r.estado)}</Chip>} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Dato label="Planta">{r.plantaNombre ?? '—'}</Dato>
            <Dato label="Ubicación">{r.ubicacion || r.plantaNombre || '—'}</Dato>
            <Dato label="Modalidad">{r.modalidad === 'hibrida' ? 'Híbrida' : r.modalidad === 'remota' ? 'Remota' : 'Presencial'}</Dato>
            <Dato label="Sueldo">{r.sueldoRango || '—'}</Dato>
            <Dato label="Cupos">{String(r.headcount)}</Dato>
            <Dato label="Prioridad">{r.prioridad}</Dato>
            <Dato label="Fecha requerida">{r.fechaRequerida ?? '—'}</Dato>
            <Dato label="Publicación">{r.fechaPublicacion ? r.fechaPublicacion.slice(0, 10) : '—'}</Dato>
            <Dato label="Solicitante">{r.solicitanteNombre ?? '—'}</Dato>
            <Dato label="Analista">{r.analistaNombre ?? '—'}</Dato>
          </div>
          <p className="mt-5 whitespace-pre-wrap text-[13px] text-muted">{r.descripcion || 'Sin descripción.'}</p>
          {r.funciones && (
            <div className="mt-5">
              <h3 className="text-[13px] font-semibold text-ink">Funciones principales</h3>
              <p className="mt-1 whitespace-pre-wrap text-[13px] text-muted">{r.funciones}</p>
            </div>
          )}
          {r.requisitos && (
            <div className="mt-4">
              <h3 className="text-[13px] font-semibold text-ink">Requisitos</h3>
              <p className="mt-1 whitespace-pre-wrap text-[13px] text-muted">{r.requisitos}</p>
            </div>
          )}
          {r.beneficios && (
            <div className="mt-4">
              <h3 className="text-[13px] font-semibold text-ink">Beneficios</h3>
              <p className="mt-1 whitespace-pre-wrap text-[13px] text-muted">{r.beneficios}</p>
            </div>
          )}
          {(r.filtros ?? []).length > 0 && (
            <div className="mt-5 border-t border-line pt-4">
              <h3 className="text-[13px] font-semibold text-ink">Preguntas de filtro</h3>
              <ul className="mt-2 space-y-1 text-[12px] text-muted">
                {(r.filtros ?? []).map((f) => (
                  <li key={f.id}>
                    {f.pregunta} · esperado: <b className="text-ink">{f.respuestaEsperada ? 'Sí' : 'No'}</b>
                    {f.excluyente ? ' · excluyente' : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {r.motivoRechazo && <Alert tone="err">Motivo de rechazo: {r.motivoRechazo}</Alert>}
        </Card>
        <Card>
          <CardTitle title="Acciones" description="El flujo cambia según el estado actual." />
          <div className="flex flex-wrap gap-2">
            {!puedeAccionar && !puedeEnviar ? (
              <p className="text-[13px] text-muted">
                {usuario?.rol === 'jefatura'
                  ? 'Tu vacante está en revisión o ya fue procesada por Reclutamiento.'
                  : 'Solo lectura: tu rol no puede cambiar el estado.'}
              </p>
            ) : (
              <>
                {puedeEnviar && (
                  <Button disabled={guardando} onClick={() => void ejecutar('enviar')}>
                    Enviar a revisión
                  </Button>
                )}
                {puedeAccionar && (ACCIONES[r.estado] ?? []).map((a) => (
                  <Button
                    key={a.accion}
                    variant={a.accion === 'rechazar' || a.accion === 'cancelar' ? 'ghost' : 'solid'}
                    disabled={guardando}
                    onClick={() => void ejecutar(a.accion)}
                  >
                    {a.label}
                  </Button>
                ))}
              </>
            )}
            {puedeAccionar && !ACCIONES[r.estado] && <p className="text-[13px] text-muted">No hay acciones disponibles.</p>}
          </div>
        </Card>
      </div>
    </>
  );
}
