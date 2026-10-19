// Admin: plantilla genérica + auditoría persistente (ERS §7, DEV-07). La
// auditoría la escribe solo el servidor y se lee de GET /api/eventos.
import { Alert, Button, Card, Chip } from '../components/ui';
import { fechaHoraLegible } from '../lib/logic';
import { puede } from '../lib/permisos';
import { useCarga } from '../lib/useCarga';
import { useAcciones, useStore } from '../lib/useStore';

const ACCIONES: Record<string, string> = {
  crear: 'creó la solicitud',
  editar: 'editó la solicitud',
  eliminar: 'envió a papelera la solicitud',
  transicion: 'cambió el estado',
  aceptar: 'aceptó la postulación',
  rechazar: 'rechazó la postulación',
  guardar_borrador: 'guardó el borrador del informe',
  aprobar: 'aprobó el informe',
};

export function AdminPage() {
  const { api, state, usuario } = useStore();
  const acciones = useAcciones();
  const verAuditoria = puede(usuario, 'auditoria:ver');
  const { datos: eventos, error, cargando, recargar } = useCarga(verAuditoria ? 'eventos' : null, () =>
    acciones.leer(() => api.listarEventos()),
  );

  const nombreDe = (id: string | null) => (id ? state.solicitudes.find((s) => s.id === id)?.nombre ?? '' : '');

  return (
    <div>
      <h2 className="text-2xl font-semibold">Administración</h2>
      <p className="text-muted text-sm mt-1 mb-5">Plantilla genérica del informe y auditoría del sistema.</p>

      <div className="grid gap-4" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.2fr)' }}>
        <Card>
          <h3 className="text-base font-semibold">Plantilla genérica “Informe selección”</h3>
          <p className="text-muted text-sm">Un template para las 14 familias (la empresa no entrega el archivo). Escala 1-5 + evidencia citada.</p>
          <ol className="list-decimal pl-5 mt-2 space-y-1.5 text-[13px]">
            <li>Datos postulante + cargo + analista + fechas</li>
            <li>{state.catalogos.competencias.length} competencias ({state.catalogos.competencias.join(' · ')}) con escala 1-5 + cita</li>
            <li>Síntesis / Fortalezas / Brechas / Ajuste ALTO-MEDIO-BAJO</li>
            <li>Categoría final aprobada por el evaluador</li>
          </ol>
        </Card>
        <Card>
          <div className="flex items-center mb-2">
            <h3 className="text-base font-semibold">Auditoría (eventos)</h3>
            {verAuditoria && <Button variant="ghost" sm className="ml-auto" onClick={recargar}>Actualizar</Button>}
          </div>
          {!verAuditoria && <p className="text-muted text-sm">Tu rol no tiene acceso a la auditoría.</p>}
          {error && <Alert tone="err">No se pudo cargar la auditoría: {error}</Alert>}
          {cargando && <p className="text-muted text-sm" role="status">Cargando…</p>}
          {eventos && (
            <div className="text-[13px] max-h-[360px] overflow-y-auto">
              {eventos.length === 0 && <span className="text-muted">Sin eventos registrados aún.</span>}
              {eventos.map((e) => (
                <div key={e.id} className="py-1.5 border-b border-line">
                  <span className="text-muted">{fechaHoraLegible(e.createdAt)}</span> — <b>{e.actor || 'Sistema'}</b>{' '}
                  {ACCIONES[e.accion] ?? e.accion} {nombreDe(e.solicitudId)}
                  {e.toEstado && <span className="text-muted"> ({e.fromEstado ? `${e.fromEstado} → ` : ''}{e.toEstado})</span>}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-4 flex gap-2 flex-wrap">
        <Chip>Secretos solo en variables de entorno</Chip>
        <Chip>Auditoría inmutable: la escribe el servidor</Chip>
      </div>
    </div>
  );
}
