// Auditoría global: solo lectura para admin y jefatura.
import { Link, useSearchParams } from 'react-router-dom';
import { apiAuditoria } from '../api/auditoria';
import { Alert, Button, Card, Empty, Field, Input, PageHeader, Select } from '../components/ui';
import { Paginacion, offsetValido, TAMANO_PAGINA } from '../components/Paginacion';
import type { EventoAuditoria } from '../lib/types';
import { useCarga } from '../lib/useCarga';

const ACCIONES: Record<string, string> = {
  solicitud_creada: 'Solicitud creada',
  solicitud_actualizada: 'Solicitud actualizada',
  estado_cambiado: 'Estado cambiado',
  planner_movido: 'Etapa del Planner actualizada',
  entrevista_agendada: 'Entrevista agendada',
  entrevista_reagendada: 'Entrevista reagendada',
  entrevista_cancelada: 'Entrevista cancelada',
  confirmacion_actualizada: 'Confirmación actualizada',
  informacion_solicitada: 'Antecedentes solicitados',
  mensaje_enviado: 'Mensaje enviado',
  informe_enviado: 'Informe enviado',
  informe_generado: 'Informe generado',
  informe_ia_generado: 'Informe IA generado',
  transcripcion_procesada: 'Transcripción procesada',
  solicitud_cerrada: 'Solicitud cerrada',
  postulacion_creada: 'Postulación recibida',
  postulacion_aceptada: 'Postulación aceptada',
  postulacion_rechazada: 'Postulación rechazada',
  evaluacion_creada: 'Evaluación creada',
  evaluacion_actualizada: 'Evaluación actualizada',
  documento_subido: 'Documento subido',
  expediente_consultado: 'Expediente consultado',
  perfil_creado: 'Perfil creado',
  perfil_actualizado: 'Perfil actualizado',
  perfil_aprobado: 'Perfil aprobado',
  requisicion_creada: 'Requisición creada',
  requisicion_actualizada: 'Requisición actualizada',
  requisicion_enviar: 'Requisición enviada',
  requisicion_aprobar: 'Requisición aprobada',
  requisicion_rechazar: 'Requisición rechazada',
  requisicion_publicar: 'Requisición publicada',
  requisicion_cerrar: 'Requisición cerrada',
  requisicion_cancelar: 'Requisición cancelada',
};

const ENTIDADES = ['solicitud', 'candidato', 'postulacion', 'evaluacion', 'documento', 'requisicion', 'perfil'];

function enlace(evento: EventoAuditoria): string | null {
  if (!evento.entidadId) return null;
  switch (evento.entidad) {
    case 'solicitud': return `/solicitudes/${evento.entidadId}`;
    case 'candidato': return `/candidatos/${evento.entidadId}`;
    case 'requisicion': return `/requisiciones/${evento.entidadId}`;
    case 'perfil': return '/administracion/perfiles';
    default: return null;
  }
}

function resumenDatos(datos: Record<string, unknown>): string {
  const partes = Object.entries(datos)
    .filter(([, valor]) => valor !== null && valor !== undefined && valor !== '')
    .slice(0, 3)
    .map(([clave, valor]) => `${clave}: ${typeof valor === 'object' ? JSON.stringify(valor) : String(valor)}`);
  return partes.join(' · ');
}

export function AuditoriaPage() {
  const [params, setParams] = useSearchParams();
  const offset = offsetValido(params.get('offset'));
  const filtros = {
    actor: params.get('actor') ?? '',
    entidad: params.get('entidad') ?? '',
    accion: params.get('accion') ?? '',
    desde: params.get('desde') ?? '',
    hasta: params.get('hasta') ?? '',
    limit: TAMANO_PAGINA,
    offset,
  };
  const clave = params.toString();
  const { datos, cargando, error, recargar } = useCarga(() => apiAuditoria.listar(filtros), [clave]);

  function setFiltro(k: string, v: string) {
    const p = new URLSearchParams(params);
    p.delete('offset');
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  }

  const hayFiltros = ['actor', 'entidad', 'accion', 'desde', 'hasta'].some((k) => params.get(k));

  return (
    <>
      <PageHeader
        title="Auditoría"
        subtitle="Quién hizo cada cambio y cuándo."
        actions={hayFiltros ? <Button variant="ghost" sm onClick={() => setParams({}, { replace: true })}>Limpiar filtros</Button> : undefined}
      />

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Actor" htmlFor="auditoria-actor">
            <Input id="auditoria-actor" value={filtros.actor} placeholder="Nombre o correo" onChange={(e) => setFiltro('actor', e.target.value)} />
          </Field>
          <Field label="Entidad" htmlFor="auditoria-entidad">
            <Select id="auditoria-entidad" value={filtros.entidad} onChange={(e) => setFiltro('entidad', e.target.value)}>
              <option value="">Todas</option>
              {ENTIDADES.map((e) => <option key={e} value={e}>{e}</option>)}
            </Select>
          </Field>
          <Field label="Acción" htmlFor="auditoria-accion">
            <Input id="auditoria-accion" value={filtros.accion} placeholder="Ej: estado_cambiado" onChange={(e) => setFiltro('accion', e.target.value)} />
          </Field>
          <Field label="Desde" htmlFor="auditoria-desde">
            <Input id="auditoria-desde" type="date" value={filtros.desde} onChange={(e) => setFiltro('desde', e.target.value)} />
          </Field>
          <Field label="Hasta" htmlFor="auditoria-hasta">
            <Input id="auditoria-hasta" type="date" value={filtros.hasta} onChange={(e) => setFiltro('hasta', e.target.value)} />
          </Field>
        </div>
      </Card>

      {error && (
        <Alert tone="err">
          {error}{' '}
          <Button sm variant="ghost" onClick={() => void recargar()}>Reintentar</Button>
        </Alert>
      )}

      {!error && (
        <Card className="p-0 overflow-x-auto">
          {cargando ? <Empty>Cargando…</Empty> : !datos?.length ? <Empty>Sin eventos para los filtros actuales.</Empty> : (
            <table className="w-full text-[13px]">
              <thead className="text-left text-[11px] font-medium text-muted">
                <tr className="border-b border-line">
                  <th className="px-4 py-3 font-medium">Fecha</th>
                  <th className="px-4 py-3 font-medium">Actor</th>
                  <th className="px-4 py-3 font-medium">Acción</th>
                  <th className="px-4 py-3 font-medium">Entidad</th>
                  <th className="px-4 py-3 font-medium hidden lg:table-cell">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {datos.map((evento) => {
                  const href = enlace(evento);
                  return (
                    <tr key={evento.id} className="border-b border-line last:border-0">
                      <td className="px-4 py-3 tabular-nums text-muted whitespace-nowrap">
                        {new Date(evento.creadoEn).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{evento.actorNombre ?? 'Sistema'}</p>
                        <p className="text-[11px] capitalize text-muted">{evento.actorRol ?? '—'}</p>
                      </td>
                      <td className="px-4 py-3">{ACCIONES[evento.accion] ?? evento.accion}</td>
                      <td className="px-4 py-3">
                        <span className="capitalize">{evento.entidad}</span>
                        {href && (
                          <Link to={href} className="ml-2 text-[12px] font-medium text-ink hover:underline">
                            Ver
                          </Link>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[12px] text-muted hidden lg:table-cell">{resumenDatos(evento.datos) || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      )}

      <Paginacion
        offset={offset}
        cantidad={datos?.length ?? 0}
        cargando={cargando || Boolean(error)}
        cambiar={(nuevo) => {
          const p = new URLSearchParams(params);
          p.set('offset', String(nuevo));
          setParams(p);
        }}
      />
    </>
  );
}
