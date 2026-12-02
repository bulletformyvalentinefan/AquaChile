// M365: configuración del workspace (solo admin) y prueba de conexión.
// Los datos de Planner, SharePoint y Teams se ven en sus pantallas propias.
import { useEffect, useState, type FormEvent } from 'react';
import { mensajeError } from '../api/cliente';
import { apiM365 } from '../api/m365';
import { Alert, Button, Card, CardTitle, Chip, Empty, Field, Input, PageHeader } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import type {
  ComprobacionM365,
  DatosWorkspaceM365,
  ResultadoConexionM365,
  WorkspaceM365,
} from '../lib/types';
import { useCarga } from '../lib/useCarga';

function desdeWorkspace(workspace: WorkspaceM365 | null): DatosWorkspaceM365 {
  return {
    nombre: workspace?.nombre ?? '',
    tenantDominio: workspace?.tenantDominio ?? '',
    siteId: workspace?.siteId ?? '',
    driveId: workspace?.driveId ?? '',
    plannerGroupId: workspace?.plannerGroupId ?? '',
    plannerPlanId: workspace?.plannerPlanId ?? '',
    organizerId: workspace?.organizerId ?? '',
    senderEmail: workspace?.senderEmail ?? '',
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
        <Field label="Correo remitente" htmlFor="m365-remitente">
          <Input
            id="m365-remitente"
            value={datos.senderEmail}
            onChange={(e) => cambiar('senderEmail', e.target.value)}
            placeholder="seleccion@aquachile.cl"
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
        <Chip tone={resultado.ok ? 'exito' : 'rechazo'}>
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

export function M365Page() {
  const { usuario } = useSesion();
  const esAdmin = usuario ? puede(usuario.rol, 'configurarM365') : false;
  const estado = useCarga(() => (esAdmin ? apiM365.estado() : Promise.resolve(null)), [esAdmin]);
  const workspace = estado.datos?.workspace ?? null;
  const [probando, setProbando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoConexionM365 | null>(null);
  const [errorPrueba, setErrorPrueba] = useState('');
  const [sincronizandoEquipo, setSincronizandoEquipo] = useState(false);
  const [equipo, setEquipo] = useState<{ total: number; agregados: string[]; errores: { correo: string; error: string }[] } | null>(null);
  const [errorEquipo, setErrorEquipo] = useState('');

  if (!esAdmin) {
    return <Alert tone="err">No tienes permisos para configurar Microsoft 365.</Alert>;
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

  async function sincronizarEquipo() {
    setSincronizandoEquipo(true);
    setErrorEquipo('');
    setEquipo(null);
    try {
      setEquipo(await apiM365.sincronizarEquipo());
    } catch (e) {
      setErrorEquipo(mensajeError(e));
    } finally {
      setSincronizandoEquipo(false);
    }
  }

  const credenciales = estado.datos?.credencialesConfiguradas;

  return (
    <div>
      <PageHeader
        title="Microsoft 365"
        subtitle="Configuración del workspace y estado de la conexión con Graph."
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Chip tone={credenciales ? 'exito' : credenciales === false ? 'rechazo' : 'neutral'}>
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

      {estado.error && (
        <Alert tone="err">
          {estado.error}{' '}
          <button className="underline" onClick={() => void estado.recargar()}>
            Reintentar
          </button>
        </Alert>
      )}

      {estado.cargando ? (
        <Card>
          <Empty>Cargando configuración…</Empty>
        </Card>
      ) : estado.error && !estado.datos ? (
        <Card>
          <Empty>No se pudo cargar el workspace. Reintenta antes de guardar cambios.</Empty>
        </Card>
      ) : (
        <Card>
          <CardTitle
            title="Workspace"
            description="Identificadores de SharePoint, Planner y Teams. Los secretos no se guardan aquí."
          />
          <FormularioWorkspace workspace={workspace} onGuardado={() => void estado.recargar()} />
          <div className="mt-4 border-t border-line pt-4">
            <Button onClick={probar} disabled={probando || !workspace} variant="ghost" sm>
              {probando ? 'Probando…' : 'Probar conexión'}
            </Button>
            {!workspace && <span className="ml-2 text-[12px] text-muted">Guarda el workspace primero.</span>}
            {errorPrueba && <Alert tone="err">{errorPrueba}</Alert>}
            {resultado && <ListaComprobaciones resultado={resultado} />}
          </div>
        </Card>
      )}

      <Card className="mt-4">
        <CardTitle
          title="Acceso del equipo"
          description="Agrega los usuarios internos al grupo de Microsoft 365 que da acceso al sitio de SharePoint."
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => void sincronizarEquipo()} disabled={sincronizandoEquipo || !workspace} variant="ghost">
            {sincronizandoEquipo ? 'Sincronizando…' : 'Sincronizar acceso del equipo'}
          </Button>
          <span className="text-[12px] text-muted">
            Usa el Group ID del workspace. Requiere permiso de administración sobre el grupo.
          </span>
        </div>
        {errorEquipo && <Alert tone="err">{errorEquipo}</Alert>}
        {equipo && (
          <div className="mt-3 space-y-2 text-[12px]">
            <p className="text-muted">
              Usuarios revisados: {equipo.total} · agregados: {equipo.agregados.length} · errores: {equipo.errores.length}
            </p>
            {equipo.agregados.length > 0 && (
              <p><b>Agregados:</b> {equipo.agregados.join(', ')}</p>
            )}
            {equipo.errores.length > 0 && (
              <ul className="list-disc pl-5 text-danger">
                {equipo.errores.map((e) => <li key={e.correo}>{e.correo}: {e.error}</li>)}
              </ul>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
