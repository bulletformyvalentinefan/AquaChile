// M365 Fase 1: workspace y lectura de Planner, SharePoint y Teams.
import { useEffect, useState, type FormEvent } from 'react';
import { mensajeError } from '../api/cliente';
import { apiM365 } from '../api/m365';
import { Alert, Button, Card, CardTitle, Chip, Empty, Field, Input, PageHeader } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import type {
  ComprobacionM365,
  DatosWorkspaceM365,
  ItemM365,
  ReunionM365,
  ResultadoConexionM365,
  TareaM365,
  WorkspaceM365,
} from '../lib/types';
import { useCarga } from '../lib/useCarga';

function fecha(valor: string | null): string {
  if (!valor) return '—';
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? valor.slice(0, 10) : d.toLocaleDateString('es-CL');
}

function fechaHora(valor: string): string {
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? valor : d.toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });
}

function peso(bytes: number | null): string {
  if (bytes === null) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function desdeWorkspace(workspace: WorkspaceM365 | null): DatosWorkspaceM365 {
  return {
    nombre: workspace?.nombre ?? '',
    tenantDominio: workspace?.tenantDominio ?? '',
    siteId: workspace?.siteId ?? '',
    driveId: workspace?.driveId ?? '',
    plannerGroupId: workspace?.plannerGroupId ?? '',
    plannerPlanId: workspace?.plannerPlanId ?? '',
    organizerId: workspace?.organizerId ?? '',
  };
}

function FormularioWorkspace({
  workspace,
  onGuardado,
}: {
  workspace: WorkspaceM365 | null;
  onGuardado: (workspace: WorkspaceM365) => void;
}) {
  const [datos, setDatos] = useState<DatosWorkspaceM365>(() => desdeWorkspace(workspace));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    setDatos(desdeWorkspace(workspace));
  }, [workspace]);

  function cambiar(campo: keyof DatosWorkspaceM365, valor: string) {
    setDatos((prev) => ({ ...prev, [campo]: valor }));
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    setGuardando(true);
    setError('');
    setAviso('');
    try {
      const guardado = await apiM365.guardar(datos);
      onGuardado(guardado);
      setAviso('Workspace guardado. Prueba la conexión.');
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Nombre" htmlFor="m365-nombre" required>
          <Input
            id="m365-nombre"
            value={datos.nombre}
            onChange={(e) => cambiar('nombre', e.target.value)}
            placeholder="AquaChile"
          />
        </Field>
        <Field label="Dominio del tenant" htmlFor="m365-dominio" required>
          <Input
            id="m365-dominio"
            value={datos.tenantDominio}
            onChange={(e) => cambiar('tenantDominio', e.target.value)}
            placeholder="aquachile.onmicrosoft.com"
          />
        </Field>
        <Field label="Site ID" htmlFor="m365-site" required>
          <Input
            id="m365-site"
            value={datos.siteId}
            onChange={(e) => cambiar('siteId', e.target.value)}
            placeholder="hostname,siteId,webId"
          />
        </Field>
        <Field label="Drive ID" htmlFor="m365-drive" required>
          <Input
            id="m365-drive"
            value={datos.driveId}
            onChange={(e) => cambiar('driveId', e.target.value)}
            placeholder="b!..."
          />
        </Field>
        <Field label="Group ID de Planner" htmlFor="m365-grupo">
          <Input
            id="m365-grupo"
            value={datos.plannerGroupId}
            onChange={(e) => cambiar('plannerGroupId', e.target.value)}
            placeholder="Opcional"
          />
        </Field>
        <Field label="Plan ID de Planner" htmlFor="m365-plan">
          <Input
            id="m365-plan"
            value={datos.plannerPlanId}
            onChange={(e) => cambiar('plannerPlanId', e.target.value)}
            placeholder="Opcional"
          />
        </Field>
        <Field label="Organizador de Teams" htmlFor="m365-organizador">
          <Input
            id="m365-organizador"
            value={datos.organizerId}
            onChange={(e) => cambiar('organizerId', e.target.value)}
            placeholder="reclutamiento@aquachile.cl"
          />
        </Field>
      </div>

      <p className="text-[11px] leading-relaxed text-muted">
        Los IDs se obtienen en Graph Explorer. El cliente y el secreto de la app viven en el servidor,
        no en esta pantalla.
      </p>

      {error && <Alert tone="err">{error}</Alert>}
      {aviso && <Alert>{aviso}</Alert>}

      <div>
        <Button type="submit" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar workspace'}
        </Button>
      </div>
    </form>
  );
}

function ListaComprobaciones({ resultado }: { resultado: ResultadoConexionM365 }) {
  return (
    <div className="mt-4 border-t border-line pt-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Chip tone={resultado.ok ? 'mint' : 'peach'}>
          {resultado.ok ? 'Conexión OK' : 'Revisar conexión'}
        </Chip>
        <span className="text-[11px] text-muted">Microsoft Graph</span>
      </div>
      <ul className="flex flex-col gap-1.5">
        {resultado.comprobaciones.map((c: ComprobacionM365) => (
          <li key={c.nombre} className="text-[13px] leading-relaxed">
            <b className={c.ok ? 'text-ink' : 'text-danger'}>{c.ok ? 'OK' : 'Error'} · {c.nombre}:</b>{' '}
            <span className="text-muted">{c.detalle}</span>
            {c.requestId && <span className="text-muted"> (request-id: {c.requestId})</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TarjetaPlanner({ tareas, falta }: { tareas: ReturnType<typeof useCarga<TareaM365[]>>; falta: boolean }) {
  return (
    <Card>
      <CardTitle title="Planner" description="Tareas del plan configurado. Solo lectura." />
      {falta ? (
        <Empty>Configura el plan de Planner para ver sus tareas.</Empty>
      ) : tareas.cargando ? (
        <p className="text-sm text-muted">Cargando tareas…</p>
      ) : tareas.error ? (
        <Alert tone="err">{tareas.error}</Alert>
      ) : !tareas.datos?.length ? (
        <Empty>No hay tareas en el plan.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {tareas.datos.map((tarea) => (
            <li key={tarea.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-ink">{tarea.titulo}</p>
                <p className="mt-0.5 text-[12px] text-muted">
                  {tarea.bucketNombre} · {tarea.porcentaje}% · vence {fecha(tarea.vencimiento)}
                </p>
              </div>
              <a
                href={tarea.url}
                target="_blank"
                rel="noreferrer"
                className="text-[12px] font-medium text-ink underline underline-offset-4"
              >
                Abrir en Planner
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function TarjetaSharePoint({
  items,
  falta,
  ruta,
  setRuta,
  abrirRuta,
}: {
  items: ReturnType<typeof useCarga<ItemM365[]>>;
  falta: boolean;
  ruta: string;
  setRuta: (ruta: string) => void;
  abrirRuta: (evento: FormEvent) => void;
}) {
  return (
    <Card>
      <CardTitle title="SharePoint" description="Biblioteca configurada. Solo lectura." />
      {falta ? (
        <Empty>Configura el site y el drive de SharePoint.</Empty>
      ) : (
        <>
          <form onSubmit={abrirRuta} className="mb-4 flex flex-wrap gap-2">
            <Input
              aria-label="Ruta de SharePoint"
              value={ruta}
              onChange={(e) => setRuta(e.target.value)}
              placeholder="Carpeta/Subcarpeta (vacío = raíz)"
              className="max-w-md"
            />
            <Button type="submit" sm variant="ghost">
              Ver carpeta
            </Button>
          </form>
          {items.cargando ? (
            <p className="text-sm text-muted">Cargando archivos…</p>
          ) : items.error ? (
            <Alert tone="err">{items.error}</Alert>
          ) : !items.datos?.length ? (
            <Empty>No hay archivos en esta carpeta.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {items.datos.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="material-symbols-rounded text-[20px] text-muted" aria-hidden>
                      {item.esCarpeta ? 'folder' : 'description'}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-ink">{item.nombre}</p>
                      <p className="text-[12px] text-muted">
                        {item.esCarpeta ? 'Carpeta' : peso(item.tamano)} · {fecha(item.modificado)}
                      </p>
                    </div>
                  </div>
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[12px] font-medium text-ink underline underline-offset-4"
                    >
                      Abrir
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}

function TarjetaTeams({ reuniones, falta }: { reuniones: ReturnType<typeof useCarga<ReunionM365[]>>; falta: boolean }) {
  return (
    <Card>
      <CardTitle title="Teams" description="Reuniones con enlace de Teams del organizador configurado." />
      {falta ? (
        <Empty>Configura el organizador de Teams para ver sus reuniones.</Empty>
      ) : reuniones.cargando ? (
        <p className="text-sm text-muted">Cargando reuniones…</p>
      ) : reuniones.error ? (
        <Alert tone="err">{reuniones.error}</Alert>
      ) : !reuniones.datos?.length ? (
        <Empty>No hay reuniones de Teams en el rango consultado.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {reuniones.datos.map((reunion) => (
            <li key={reunion.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-ink">{reunion.asunto}</p>
                <p className="mt-0.5 text-[12px] text-muted">
                  {fechaHora(reunion.inicio)} · {fechaHora(reunion.fin)}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {reunion.urlReunion && (
                  <a
                    href={reunion.urlReunion}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[12px] font-medium text-ink underline underline-offset-4"
                  >
                    Entrar a Teams
                  </a>
                )}
                {reunion.urlWeb && (
                  <a
                    href={reunion.urlWeb}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[12px] font-medium text-ink underline underline-offset-4"
                  >
                    Ver en Outlook
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function M365Page() {
  const { usuario } = useSesion();
  const esAdmin = usuario ? puede(usuario.rol, 'configurarM365') : false;
  const puedeVer = usuario ? puede(usuario.rol, 'verM365') : false;
  const estado = useCarga(
    () => (puedeVer ? apiM365.estado() : Promise.resolve(null)),
    [puedeVer],
  );
  const workspace = estado.datos?.workspace ?? null;
  const [ruta, setRuta] = useState('');
  const [rutaAplicada, setRutaAplicada] = useState('');
  const [probando, setProbando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoConexionM365 | null>(null);
  const [errorPrueba, setErrorPrueba] = useState('');

  const tareas = useCarga(
    () => (workspace?.plannerPlanId ? apiM365.tareas() : Promise.resolve([])),
    [workspace?.plannerPlanId],
  );
  const items = useCarga(
    () => (workspace?.driveId ? apiM365.items(rutaAplicada) : Promise.resolve([])),
    [workspace?.driveId, rutaAplicada],
  );
  const reuniones = useCarga(
    () => (workspace?.organizerId ? apiM365.reuniones() : Promise.resolve([])),
    [workspace?.organizerId],
  );

  function abrirRuta(evento: FormEvent) {
    evento.preventDefault();
    if (ruta === rutaAplicada) {
      void items.recargar();
    } else {
      setRutaAplicada(ruta);
    }
  }

  async function probar() {
    setProbando(true);
    setErrorPrueba('');
    try {
      setResultado(await apiM365.probar());
    } catch (e) {
      setErrorPrueba(mensajeError(e));
    } finally {
      setProbando(false);
    }
  }

  function recargarTodo() {
    void estado.recargar();
    void tareas.recargar();
    void items.recargar();
    void reuniones.recargar();
  }

  if (!puedeVer) {
    return <Alert tone="err">No tienes permisos para ver Microsoft 365.</Alert>;
  }

  const credenciales = estado.datos?.credencialesConfiguradas;

  return (
    <div>
      <PageHeader
        title="Microsoft 365"
        subtitle="Lectura de Planner, SharePoint y Teams. La escritura queda para una etapa posterior."
        actions={
          <Button variant="ghost" onClick={recargarTodo} disabled={estado.cargando}>
            Actualizar
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Chip tone={credenciales ? 'mint' : credenciales === false ? 'peach' : 'neutral'}>
          {credenciales ? 'Graph conectado' : credenciales === false ? 'Sin credenciales' : 'Cargando…'}
        </Chip>
      </div>

      {credenciales === false && (
        <Alert>
          Faltan las credenciales de Microsoft Graph en el servidor
          (<code>AZURE_TENANT_ID</code>, <code>AZURE_CLIENT_ID</code> y <code>AZURE_CLIENT_SECRET</code>).
          Configúralas y reinicia el backend.
        </Alert>
      )}

      {estado.error && <Alert tone="err">{estado.error}</Alert>}

      {esAdmin && (
        <Card className="mb-5">
          <CardTitle
            title="Workspace"
            description="Identificadores de SharePoint y Planner. Los secretos no se guardan aquí."
          />
          <FormularioWorkspace
            workspace={workspace}
            onGuardado={() => void estado.recargar()}
          />
          <div className="mt-4 border-t border-line pt-4">
            <Button onClick={probar} disabled={probando || !workspace} variant="ghost" sm>
              {probando ? 'Probando…' : 'Probar conexión'}
            </Button>
            {!workspace && <span className="ml-2 text-[12px] text-muted">Guarda el workspace primero.</span>}
            {errorPrueba && <Alert tone="err" >{errorPrueba}</Alert>}
            {resultado && <ListaComprobaciones resultado={resultado} />}
          </div>
        </Card>
      )}

      <div className="grid gap-5">
        <TarjetaPlanner tareas={tareas} falta={!workspace?.plannerPlanId} />
        <TarjetaSharePoint
          items={items}
          falta={!workspace?.driveId}
          ruta={ruta}
          setRuta={setRuta}
          abrirRuta={abrirRuta}
        />
        <TarjetaTeams reuniones={reuniones} falta={!workspace?.organizerId} />
      </div>
    </div>
  );
}
