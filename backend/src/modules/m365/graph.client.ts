// Cliente Microsoft Graph app-only para la Fase 1 de lectura.
// No usa SDK: token cacheado, reintentos y errores tipificados.
import { HttpError } from '../../errores.js';
import type {
  CarpetaSharePoint,
  ClienteM365,
  Comprobacion,
  DatosSuscripcionGraph,
  ItemDrive,
  MiembroGrupo,
  ReporteAsistencia,
  ResultadoConexion,
  ReunionCreada,
  ReunionTeams,
  SuscripcionGraph,
  TareaPlanner,
  TranscripcionTeams,
  UsuarioGraph,
  WorkspaceM365,
} from './m365.model.js';

const GRAPH_URL = 'https://graph.microsoft.com/v1.0';
const LOGIN_URL = 'https://login.microsoftonline.com';

interface OpcionesClienteGraph {
  tenantId: string;
  clientId: string;
  clientSecret: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxIntentos?: number;
  esperar?: (ms: number) => Promise<void>;
}

interface OpcionesFetchGraph {
  method?: string;
  headers?: Record<string, string>;
  body?: string | Uint8Array;
}

interface RespuestaLista<T> {
  value?: T[];
  '@odata.nextLink'?: string;
}

interface GraphPlannerTask {
  id: string;
  title: string;
  bucketId: string;
  percentComplete: number;
  startDateTime?: string | null;
  dueDateTime?: string | null;
  createdDateTime: string;
}

interface GraphPlannerBucket {
  id: string;
  name: string;
  orderHint?: string;
}

interface GraphDriveItem {
  id: string;
  name: string;
  folder?: unknown;
  size?: number;
  webUrl?: string;
  lastModifiedDateTime?: string;
}

interface GraphEvento {
  id: string;
  subject?: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  isOnlineMeeting?: boolean;
  onlineMeeting?: { joinUrl?: string } | null;
  webLink?: string;
}

export class GraphError extends HttpError {
  constructor(
    public codigo: string,
    status: number,
    mensaje: string,
    public requestId?: string,
  ) {
    super(status, mensaje, { codigo, ...(requestId ? { requestId } : {}) });
  }
}

function statusHttp(status: number): number {
  if (status === 404) return 404;
  if (status === 429) return 429;
  return 502;
}

function mensajeHttp(status: number): string {
  if (status === 400) return 'Microsoft 365 rechazó la solicitud.';
  if (status === 401) return 'Microsoft 365 rechazó la autenticación de la aplicación.';
  if (status === 403) return 'Microsoft 365 rechazó el permiso. Revisa el consentimiento y los permisos de la aplicación.';
  if (status === 404) return 'No se encontró el recurso configurado en Microsoft 365.';
  if (status === 429) return 'Microsoft 365 limitó las solicitudes. Reintenta en unos segundos.';
  return 'Microsoft 365 no está disponible. Reintenta más tarde.';
}

function aIso(valor: string): string {
  const fecha = new Date(valor.endsWith('Z') ? valor : `${valor}Z`);
  return Number.isNaN(fecha.getTime()) ? valor : fecha.toISOString();
}

const codificar = (valor: string) => encodeURIComponent(valor);

export function crearClienteGraph(opciones: OpcionesClienteGraph): ClienteM365 {
  const {
    tenantId,
    clientId,
    clientSecret,
    baseUrl = GRAPH_URL,
    fetchImpl = fetch,
    timeoutMs = 15_000,
    maxIntentos = 3,
    esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = opciones;

  let token: { valor: string; expiraEn: number } | null = null;
  let pidiendoToken: Promise<string> | null = null;

  async function solicitarToken(): Promise<string> {
    let respuesta: Response;
    try {
      respuesta = await fetchImpl(`${LOGIN_URL}/${codificar(tenantId)}/oauth2/v2.0/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          scope: 'https://graph.microsoft.com/.default',
          grant_type: 'client_credentials',
        }).toString(),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new GraphError('GRAPH_AUTH', 502, 'No se pudo conectar con Microsoft 365 para autenticar.');
    }

    if (!respuesta.ok) {
      throw new GraphError(
        'GRAPH_AUTH',
        502,
        'Microsoft 365 rechazó las credenciales. Revisa AZURE_TENANT_ID, AZURE_CLIENT_ID y AZURE_CLIENT_SECRET.',
      );
    }

    const datos = (await respuesta.json()) as { access_token?: string; expires_in?: number };
    if (!datos.access_token || !datos.expires_in) {
      throw new GraphError('GRAPH_AUTH', 502, 'Microsoft 365 devolvió una autenticación sin token válido.');
    }
    token = { valor: datos.access_token, expiraEn: Date.now() + datos.expires_in * 1000 };
    return token.valor;
  }

  // Las llamadas en paralelo comparten la misma petición de token.
  function obtenerToken(): Promise<string> {
    if (token && token.expiraEn > Date.now() + 60_000) return Promise.resolve(token.valor);
    pidiendoToken ??= solicitarToken().finally(() => {
      pidiendoToken = null;
    });
    return pidiendoToken;
  }

  async function graphFetch(ruta: string, init: OpcionesFetchGraph = {}): Promise<Response> {
    const url = ruta.startsWith('https://') ? ruta : `${baseUrl}${ruta}`;

    for (let intento = 1; intento <= maxIntentos; intento += 1) {
      // Fuera del try: un fallo de autenticación no es un error de red.
      const authorization = `Bearer ${await obtenerToken()}`;
      let respuesta: Response;
      try {
        respuesta = await fetchImpl(url, {
          method: init.method ?? 'GET',
          headers: {
            Authorization: authorization,
            Accept: 'application/json',
            ...init.headers,
          },
          body: init.body as BodyInit,
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        if (intento === maxIntentos) {
          throw new GraphError('GRAPH_RED', 502, 'No se pudo conectar con Microsoft 365.');
        }
        await esperar(500 * 2 ** (intento - 1));
        continue;
      }

      if (respuesta.ok) return respuesta;

      const requestId = respuesta.headers.get('request-id') ?? undefined;
      const transitorio = respuesta.status === 429 || respuesta.status >= 500;
      if (transitorio && intento < maxIntentos) {
        const retryAfter = Number(respuesta.headers.get('retry-after'));
        const esperaMs = Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : 500 * 2 ** (intento - 1);
        // shortcut: no esperamos más de 10 s en una petición HTTP; si Graph
        // pide más, devolvemos GRAPH_429 y el usuario reintenta.
        if (esperaMs <= 10_000) {
          await esperar(esperaMs);
          continue;
        }
      }

      // El código de error de Graph (MailboxNotEnabledForRESTAPI, etc.) es
      // más útil para diagnosticar que el mensaje genérico por estado.
      let codigoGraph: string | undefined;
      try {
        const cuerpo = (await respuesta.json()) as { error?: { code?: string } };
        codigoGraph = cuerpo.error?.code;
      } catch {
        // El cuerpo no es JSON; se mantiene el mensaje genérico.
      }

      throw new GraphError(
        `GRAPH_${respuesta.status}`,
        statusHttp(respuesta.status),
        mensajeHttp(respuesta.status) + (codigoGraph ? ` (${codigoGraph})` : ''),
        requestId,
      );
    }

    throw new GraphError('GRAPH_RED', 502, 'No se pudo completar la solicitud a Microsoft 365.');
  }

  async function graphJson<T>(ruta: string, headers?: Record<string, string>): Promise<T> {
    const respuesta = await graphFetch(ruta, { headers });
    try {
      return (await respuesta.json()) as T;
    } catch {
      throw new GraphError('GRAPH_JSON', 502, 'Microsoft 365 devolvió una respuesta ilegible.');
    }
  }

  async function graphEscribir<T>(ruta: string, payload: unknown, metodo: 'POST' | 'PATCH' = 'POST'): Promise<T> {
    const respuesta = await graphFetch(ruta, {
      method: metodo,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    try {
      return (await respuesta.json()) as T;
    } catch {
      throw new GraphError('GRAPH_JSON', 502, 'Microsoft 365 devolvió una respuesta ilegible.');
    }
  }

  async function graphEscribirSinRespuesta(ruta: string, payload: unknown): Promise<void> {
    await graphFetch(ruta, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  }

  async function graphGetAll<T>(
    ruta: string,
    headers?: Record<string, string>,
    maxPaginas = 5,
  ): Promise<T[]> {
    const items: T[] = [];
    let siguiente: string | undefined = ruta;
    // shortcut: primeras 5 páginas; suficiente para el piloto.
    for (let pagina = 0; siguiente && pagina < maxPaginas; pagina += 1) {
      const datos: RespuestaLista<T> = await graphJson<RespuestaLista<T>>(siguiente, headers);
      items.push(...(datos.value ?? []));
      siguiente = datos['@odata.nextLink'];
    }
    return items;
  }

  async function probar(workspace: WorkspaceM365): Promise<ResultadoConexion> {
    try {
      await obtenerToken();
    } catch (error) {
      return {
        ok: false,
        comprobaciones: [{
          nombre: 'Autenticación',
          ok: false,
          detalle: error instanceof Error ? error.message : 'No se pudo autenticar.',
        }],
      };
    }

    const comprobaciones: Comprobacion[] = [];

    async function comprobar(nombre: string, fn: () => Promise<string>) {
      try {
        comprobaciones.push({ nombre, ok: true, detalle: await fn() });
      } catch (error) {
        comprobaciones.push({
          nombre,
          ok: false,
          detalle: error instanceof Error ? error.message : 'Error desconocido',
          requestId: error instanceof GraphError ? error.requestId : undefined,
        });
      }
    }

    await comprobar('Sitio', async () => {
      const sitio = await graphJson<{ displayName?: string; webUrl?: string }>(
        `/sites/${codificar(workspace.siteId)}?$select=id,displayName,webUrl`,
      );
      return sitio.displayName ? `${sitio.displayName} (${sitio.webUrl ?? 'sin URL'})` : 'Sitio accesible';
    });

    await comprobar('Biblioteca', async () => {
      const drives = await graphJson<RespuestaLista<{ id: string; name: string }>>(
        `/sites/${codificar(workspace.siteId)}/drives?$select=id,name`,
      );
      const drive = drives.value?.find((d) => d.id === workspace.driveId);
      if (!drive) {
        throw new GraphError('GRAPH_DRIVE', 502, 'El drive_id no pertenece al sitio indicado.');
      }
      return drive.name;
    });

    const planId = workspace.plannerPlanId;
    if (planId) {
      await comprobar('Planner', async () => {
        const plan = await graphJson<{ title?: string }>(
          `/planner/plans/${codificar(planId)}?$select=id,title`,
        );
        return plan.title ?? 'Plan accesible';
      });
    }

    const organizerId = workspace.organizerId;
    if (organizerId) {
      await comprobar('Teams', async () => {
        const ahora = new Date();
        const fin = new Date(ahora.getTime() + 7 * 86_400_000);
        await graphJson<unknown>(
          `/users/${codificar(organizerId)}/calendarView`
            + `?startDateTime=${codificar(ahora.toISOString())}`
            + `&endDateTime=${codificar(fin.toISOString())}`
            + '&$top=1&$select=id,subject',
          { Prefer: 'outlook.timezone="UTC"' },
        );
        return 'Calendario accesible';
      });
    }

    return { ok: comprobaciones.every((c) => c.ok), comprobaciones };
  }

  async function listarTareas(workspace: WorkspaceM365): Promise<TareaPlanner[]> {
    if (!workspace.plannerPlanId) {
      throw new HttpError(409, 'Configura el plan de Planner en el workspace');
    }

    const plan = codificar(workspace.plannerPlanId);
    const [tareas, buckets] = await Promise.all([
      graphGetAll<GraphPlannerTask>(
        `/planner/plans/${plan}/tasks?$select=id,title,bucketId,percentComplete,startDateTime,dueDateTime,createdDateTime`,
      ),
      graphGetAll<GraphPlannerBucket>(`/planner/plans/${plan}/buckets?$select=id,name`),
    ]);

    const nombres = new Map(buckets.map((bucket) => [bucket.id, bucket.name]));
    return tareas.map((tarea) => ({
      id: tarea.id,
      titulo: tarea.title,
      bucketId: tarea.bucketId,
      bucketNombre: nombres.get(tarea.bucketId) ?? tarea.bucketId,
      porcentaje: tarea.percentComplete,
      inicio: tarea.startDateTime ?? null,
      vencimiento: tarea.dueDateTime ?? null,
      creado: tarea.createdDateTime,
    }));
  }

  async function listarItems(workspace: WorkspaceM365, ruta: string): Promise<ItemDrive[]> {
    const segmentos = ruta.split('/').filter(Boolean).map(codificar).join('/');
    const sufijo = segmentos ? `/root:/${segmentos}:/children` : '/root/children';
    const items = await graphGetAll<GraphDriveItem>(
      `/drives/${codificar(workspace.driveId)}${sufijo}`
        + '?$select=id,name,folder,file,size,webUrl,lastModifiedDateTime&$top=200',
    );

    return items.map((item) => ({
      id: item.id,
      nombre: item.name,
      esCarpeta: Boolean(item.folder),
      tamano: item.size ?? null,
      url: item.webUrl ?? null,
      modificado: item.lastModifiedDateTime ?? null,
    }));
  }

  async function listarReuniones(
    workspace: WorkspaceM365,
    desde: string,
    hasta: string,
  ): Promise<ReunionTeams[]> {
    if (!workspace.organizerId) {
      throw new HttpError(409, 'Configura el organizador de Teams en el workspace');
    }

    const eventos = await graphGetAll<GraphEvento>(
      `/users/${codificar(workspace.organizerId)}/calendarView`
        + `?startDateTime=${codificar(desde)}`
        + `&endDateTime=${codificar(hasta)}`
        + '&$select=id,subject,start,end,isOnlineMeeting,onlineMeeting,webLink&$top=50',
      { Prefer: 'outlook.timezone="UTC"' },
    );

    return eventos
      .filter((evento) => evento.isOnlineMeeting && evento.onlineMeeting)
      .map((evento) => ({
        id: evento.id,
        asunto: evento.subject || '(sin asunto)',
        inicio: aIso(evento.start.dateTime),
        fin: aIso(evento.end.dateTime),
        urlReunion: evento.onlineMeeting?.joinUrl ?? null,
        urlWeb: evento.webLink ?? null,
      }));
  }

  async function crearCarpeta(workspace: WorkspaceM365, nombre: string): Promise<CarpetaSharePoint> {
    return crearCarpetaEn(workspace, null, nombre);
  }

  async function crearCarpetaEn(workspace: WorkspaceM365, parentId: string | null, nombre: string): Promise<CarpetaSharePoint> {
    const base = parentId
      ? `/drives/${codificar(workspace.driveId)}/items/${codificar(parentId)}/children`
      : `/drives/${codificar(workspace.driveId)}/root/children`;
    return graphEscribir<CarpetaSharePoint>(base, {
      name: nombre,
      folder: {},
      '@microsoft.graph.conflictBehavior': 'fail',
    });
  }

  // Mueve una carpeta existente bajo un padre y la renombra.
  async function moverCarpeta(workspace: WorkspaceM365, itemId: string, parentId: string, nombre: string): Promise<CarpetaSharePoint> {
    const respuesta = await graphFetch(`/drives/${codificar(workspace.driveId)}/items/${codificar(itemId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nombre, parentReference: { id: parentId } }),
    });
    const item = (await respuesta.json()) as GraphDriveItem;
    return { id: item.id, webUrl: item.webUrl ?? '' };
  }

  async function eliminarItem(workspace: WorkspaceM365, itemId: string): Promise<void> {
    await graphFetch(`/drives/${codificar(workspace.driveId)}/items/${codificar(itemId)}`, { method: 'DELETE' });
  }

  async function moverArchivo(workspace: WorkspaceM365, itemId: string, parentId: string, nombre: string): Promise<ItemDrive> {
    const respuesta = await graphFetch(`/drives/${codificar(workspace.driveId)}/items/${codificar(itemId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nombre, parentReference: { id: parentId } }),
    });
    try {
      const item = (await respuesta.json()) as GraphDriveItem;
      return {
        id: item.id,
        nombre: item.name,
        esCarpeta: false,
        tamano: item.size ?? null,
        url: item.webUrl ?? null,
        modificado: item.lastModifiedDateTime ?? null,
      };
    } catch {
      throw new GraphError('GRAPH_JSON', 502, 'Microsoft 365 devolvió una respuesta ilegible.');
    }
  }

  // Crea (o reutiliza) una ruta de carpetas, por ejemplo 2026/11/Nombre - Cargo.
  async function asegurarRuta(workspace: WorkspaceM365, segmentos: string[]): Promise<CarpetaSharePoint> {
    let parentId: string | null = null;
    let ruta = '';
    let url = '';
    for (const segmento of segmentos) {
      const items = await listarItems(workspace, ruta);
      const existente = items.find((item) => item.esCarpeta && item.nombre.toLowerCase() === segmento.toLowerCase());
      if (existente) {
        parentId = existente.id;
        url = existente.url ?? url;
      } else {
        const carpeta = await crearCarpetaEn(workspace, parentId, segmento);
        parentId = carpeta.id;
        url = carpeta.webUrl;
      }
      ruta = ruta ? `${ruta}/${segmento}` : segmento;
    }
    if (!parentId) throw new HttpError(400, 'La ruta de SharePoint está vacía');
    return { id: parentId, webUrl: url };
  }

  async function subirArchivo(
    workspace: WorkspaceM365,
    folderId: string,
    nombre: string,
    contenido: Uint8Array,
    mime: string,
  ): Promise<ItemDrive> {
    const respuesta = await graphFetch(
      `/drives/${codificar(workspace.driveId)}/items/${codificar(folderId)}:/${codificar(nombre)}:/content`,
      { method: 'PUT', headers: { 'Content-Type': mime }, body: contenido },
    );
    try {
      const item = (await respuesta.json()) as GraphDriveItem;
      return {
        id: item.id,
        nombre: item.name,
        esCarpeta: false,
        tamano: item.size ?? null,
        url: item.webUrl ?? null,
        modificado: item.lastModifiedDateTime ?? null,
      };
    } catch {
      throw new GraphError('GRAPH_JSON', 502, 'Microsoft 365 devolvió una respuesta ilegible.');
    }
  }

  async function descargarArchivo(
    workspace: WorkspaceM365,
    itemId: string,
  ): Promise<{ contenido: Uint8Array; mime: string }> {
    const respuesta = await graphFetch(
      `/drives/${codificar(workspace.driveId)}/items/${codificar(itemId)}/content`,
      { headers: { Accept: '*/*' } },
    );
    return {
      contenido: new Uint8Array(await respuesta.arrayBuffer()),
      mime: respuesta.headers.get('content-type') ?? 'application/octet-stream',
    };
  }

  async function listarBuckets(workspace: WorkspaceM365): Promise<{ id: string; name: string; orderHint?: string }[]> {
    if (!workspace.plannerPlanId) throw new HttpError(409, 'Configura el plan de Planner');
    return graphGetAll<GraphPlannerBucket>(`/planner/plans/${codificar(workspace.plannerPlanId)}/buckets?$select=id,name,orderHint`);
  }

  async function crearBucket(workspace: WorkspaceM365, nombre: string): Promise<{ id: string; name: string }> {
    if (!workspace.plannerPlanId) throw new HttpError(409, 'Configura el plan de Planner');
    const bucket = await graphEscribir<{ id: string }>('/planner/buckets', { planId: workspace.plannerPlanId, name: nombre, orderHint: ' !' });
    return { id: bucket.id, name: nombre };
  }

  async function crearTareaPlanner(workspace: WorkspaceM365, titulo: string, bucketId: string): Promise<{ id: string }> {
    if (!workspace.plannerPlanId) throw new HttpError(409, 'Configura el plan de Planner');
    return graphEscribir('/planner/tasks', { planId: workspace.plannerPlanId, bucketId, title: titulo });
  }

  async function moverTareaPlanner(workspace: WorkspaceM365, tareaId: string, bucketId: string): Promise<void> {
    if (!workspace.plannerPlanId) throw new HttpError(409, 'Configura el plan de Planner');
    const tarea = await graphJson<{ '@odata.etag'?: string }>(`/planner/tasks/${codificar(tareaId)}`);
    if (!tarea['@odata.etag']) throw new HttpError(502, 'Planner no devolvió el ETag de la tarea');
    await graphFetch(`/planner/tasks/${codificar(tareaId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'If-Match': tarea['@odata.etag'] },
      body: JSON.stringify({ bucketId }),
    });
  }

  async function enviarCorreo(workspace: WorkspaceM365, para: string, asunto: string, cuerpo: string): Promise<void> {
    if (!workspace.senderEmail) throw new HttpError(409, 'Configura el correo remitente en el workspace');
    await graphEscribirSinRespuesta(`/users/${codificar(workspace.senderEmail)}/sendMail`, {
      message: {
        subject: asunto,
        body: { contentType: 'Text', content: cuerpo },
        toRecipients: [{ emailAddress: { address: para } }],
      },
      saveToSentItems: true,
    });
  }

  async function crearReunion(
    workspace: WorkspaceM365,
    datos: { asunto: string; inicio: string; fin: string; invitados: string[]; organizador?: string },
  ): Promise<ReunionCreada> {
    const organizador = datos.organizador || workspace.organizerId;
    if (!organizador) throw new HttpError(409, 'Configura el organizador de Teams');
    const evento = await graphEscribir<{ id: string; onlineMeeting?: { joinUrl?: string } | null }>(
      `/users/${codificar(organizador)}/events`,
      {
        subject: datos.asunto,
        start: { dateTime: datos.inicio, timeZone: 'America/Santiago' },
        end: { dateTime: datos.fin, timeZone: 'America/Santiago' },
        isOnlineMeeting: true,
        onlineMeetingProvider: 'teamsForBusiness',
        attendees: datos.invitados.map((correo) => ({ emailAddress: { address: correo }, type: 'required' })),
      },
    );
    return { id: evento.id, joinUrl: evento.onlineMeeting?.joinUrl ?? null };
  }

  // Reagenda la reunión existente para no dejar el evento viejo en Teams.
  async function moverReunion(
    workspace: WorkspaceM365,
    eventoId: string,
    datos: { inicio: string; fin: string },
  ): Promise<void> {
    const organizador = workspace.organizerId;
    if (!organizador) throw new HttpError(409, 'Configura el organizador de Teams');
    await graphEscribir(
      `/users/${codificar(organizador)}/events/${codificar(eventoId)}`,
      { start: { dateTime: datos.inicio, timeZone: 'America/Santiago' }, end: { dateTime: datos.fin, timeZone: 'America/Santiago' } },
      'PATCH',
    );
  }

  // Cancela la entrevista: si el evento ya no existe, el objetivo está cumplido.
  async function eliminarReunion(workspace: WorkspaceM365, eventoId: string): Promise<void> {
    const organizador = workspace.organizerId;
    if (!organizador) throw new HttpError(409, 'Configura el organizador de Teams');
    try {
      await graphFetch(`/users/${codificar(organizador)}/events/${codificar(eventoId)}`, { method: 'DELETE' });
    } catch (error) {
      if (error instanceof GraphError && error.status === 404) return;
      throw error;
    }
  }

  // El joinUrl trae el Oid del organizador en su contexto.
  function idDesdeJoinUrl(joinWebUrl?: string | null): string | null {
    if (!joinWebUrl) return null;
    try {
      const contexto = new URL(joinWebUrl).searchParams.get('context');
      if (!contexto) return null;
      const datos = JSON.parse(contexto) as { Oid?: string };
      return datos.Oid ?? null;
    } catch {
      return null;
    }
  }

  async function idOrganizador(workspace: WorkspaceM365): Promise<string> {
    const organizador = workspace.organizerId;
    if (!organizador) throw new HttpError(409, 'Configura el organizador de Teams');
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(organizador)) return organizador;
    const usuario = await graphJson<{ id: string }>(`/users/${codificar(organizador)}?$select=id`);
    return usuario.id;
  }

  // Teams guarda la reunión con un id distinto al id del evento de calendario.
  async function idReunionOnline(workspace: WorkspaceM365, meetingId: string, joinWebUrl?: string | null): Promise<string> {
    if (!joinWebUrl) return meetingId;
    const userId = idDesdeJoinUrl(joinWebUrl) ?? await idOrganizador(workspace);
    const filtro = encodeURIComponent(`JoinWebUrl eq '${joinWebUrl.replace(/'/g, "''")}'`);
    const datos = await graphJson<{ value?: Array<{ id: string }> }>(
      `/users/${codificar(userId)}/onlineMeetings?$filter=${filtro}`,
    );
    return datos.value?.[0]?.id ?? meetingId;
  }

  async function obtenerOnlineMeetingId(workspace: WorkspaceM365, joinWebUrl: string): Promise<string> {
    const id = await idReunionOnline(workspace, '', joinWebUrl);
    if (!id) throw new HttpError(404, 'No se encontró la reunión online de Teams');
    return id;
  }

  async function actualizarReunionOnline(
    workspace: WorkspaceM365,
    meetingId: string,
    datos: { allowRecording?: boolean; allowTranscription?: boolean; recordAutomatically?: boolean },
    joinWebUrl?: string | null,
  ): Promise<void> {
    const userId = idDesdeJoinUrl(joinWebUrl) ?? await idOrganizador(workspace);
    await graphFetch(`/users/${codificar(userId)}/onlineMeetings/${codificar(meetingId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
    });
  }

  async function crearSuscripcion(datos: DatosSuscripcionGraph): Promise<SuscripcionGraph> {
    return graphEscribir<SuscripcionGraph>('/subscriptions', {
      changeType: 'created',
      notificationUrl: datos.notificationUrl,
      resource: datos.resource,
      clientState: datos.clientState,
      expirationDateTime: datos.expirationDateTime,
    });
  }

  async function renovarSuscripcion(subscriptionId: string, expirationDateTime: string): Promise<SuscripcionGraph> {
    const respuesta = await graphFetch(`/subscriptions/${codificar(subscriptionId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expirationDateTime }),
    });
    return (await respuesta.json()) as SuscripcionGraph;
  }

  async function eliminarSuscripcion(subscriptionId: string): Promise<void> {
    await graphFetch(`/subscriptions/${codificar(subscriptionId)}`, { method: 'DELETE' });
  }

  async function listarTranscripciones(workspace: WorkspaceM365, meetingId: string, joinWebUrl?: string | null): Promise<TranscripcionTeams[]> {
    const userId = idDesdeJoinUrl(joinWebUrl) ?? await idOrganizador(workspace);
    const onlineId = await idReunionOnline(workspace, meetingId, joinWebUrl);
    const datos = await graphJson<{ value?: Array<{ id: string; createdDateTime?: string }> }>(
      `/users/${codificar(userId)}/onlineMeetings/${codificar(onlineId)}/transcripts`,
    );
    return (datos.value ?? []).map((t) => ({ id: t.id, creadaEn: t.createdDateTime ?? null }));
  }

  async function descargarTranscripcion(workspace: WorkspaceM365, meetingId: string, transcriptId: string, joinWebUrl?: string | null): Promise<string> {
    const userId = idDesdeJoinUrl(joinWebUrl) ?? await idOrganizador(workspace);
    const onlineId = await idReunionOnline(workspace, meetingId, joinWebUrl);
    const respuesta = await graphFetch(
      `/users/${codificar(userId)}/onlineMeetings/${codificar(onlineId)}/transcripts/${codificar(transcriptId)}/content`,
      { headers: { Accept: 'text/vtt' } },
    );
    return respuesta.text();
  }

  async function listarReportesAsistencia(workspace: WorkspaceM365, meetingId: string, joinWebUrl?: string | null): Promise<ReporteAsistencia[]> {
    const userId = idDesdeJoinUrl(joinWebUrl) ?? await idOrganizador(workspace);
    const onlineId = await idReunionOnline(workspace, meetingId, joinWebUrl);
    const datos = await graphJson<{ value?: Array<{ id: string; meetingStartDateTime?: string; meetingEndDateTime?: string }> }>(
      `/users/${codificar(userId)}/onlineMeetings/${codificar(onlineId)}/attendanceReports?$top=10`,
    );
    return (datos.value ?? [])
      .map((r) => ({ id: r.id, inicio: r.meetingStartDateTime ?? null, fin: r.meetingEndDateTime ?? null }))
      .sort((a, b) => (b.fin ?? '').localeCompare(a.fin ?? ''));
  }

  async function obtenerUsuarioPorCorreo(_workspace: WorkspaceM365, correo: string): Promise<UsuarioGraph | null> {
    try {
      const datos = await graphJson<{ id: string; mail?: string; userPrincipalName?: string; displayName?: string }>(
        `/users/${codificar(correo)}?$select=id,mail,userPrincipalName,displayName`,
      );
      return { id: datos.id, correo: datos.mail ?? datos.userPrincipalName ?? null, nombre: datos.displayName ?? null };
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) return null;
      throw error;
    }
  }

  async function listarMiembrosGrupo(_workspace: WorkspaceM365, groupId: string): Promise<MiembroGrupo[]> {
    const miembros = await graphGetAll<{ id: string }>(`/groups/${codificar(groupId)}/members?$select=id&$top=999`);
    return miembros.map((m) => ({ id: m.id }));
  }

  async function agregarMiembroGrupo(_workspace: WorkspaceM365, groupId: string, usuarioId: string): Promise<void> {
    await graphFetch(`/groups/${codificar(groupId)}/members/$ref`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ '@odata.id': `${GRAPH_URL}/directoryObjects/${usuarioId}` }),
    });
  }

  async function escribirRangoExcel(
    workspace: WorkspaceM365,
    itemId: string,
    hoja: string,
    rango: string,
    valores: unknown[][],
  ): Promise<void> {
    await graphFetch(
      `/drives/${codificar(workspace.driveId)}/items/${codificar(itemId)}/workbook/worksheets/${codificar(hoja)}/range(address='${rango}')`,
      { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values: valores }) },
    );
  }

  async function deltaDrive(workspace: WorkspaceM365, deltaLink?: string | null): Promise<{ items: ItemDrive[]; deltaLink: string | null }> {
    const ruta = deltaLink ?? `/drives/${codificar(workspace.driveId)}/root/delta?$select=id,name,folder,file,size,webUrl,lastModifiedDateTime`;
    const datos = await graphJson<{ value?: GraphDriveItem[]; '@odata.deltaLink'?: string }>(ruta);
    return {
      items: (datos.value ?? []).map((item) => ({
        id: item.id,
        nombre: item.name,
        esCarpeta: Boolean(item.folder),
        tamano: item.size ?? null,
        url: item.webUrl ?? null,
        modificado: item.lastModifiedDateTime ?? null,
      })),
      deltaLink: datos['@odata.deltaLink'] ?? null,
    };
  }

  return {
    probar, listarTareas, listarItems, listarReuniones, crearCarpeta, crearCarpetaEn, asegurarRuta, moverCarpeta, eliminarItem, moverArchivo, subirArchivo,
    descargarArchivo,
    listarBuckets, crearBucket, crearTareaPlanner, moverTareaPlanner, enviarCorreo,
    crearReunion,
    moverReunion,
    eliminarReunion,
    listarTranscripciones,
    descargarTranscripcion,
    listarReportesAsistencia,
    obtenerUsuarioPorCorreo,
    listarMiembrosGrupo,
    agregarMiembroGrupo,
    obtenerOnlineMeetingId,
    actualizarReunionOnline,
    crearSuscripcion,
    renovarSuscripcion,
    eliminarSuscripcion,
    escribirRangoExcel,
    deltaDrive,
  };
}
