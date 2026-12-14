// Aplicación Express. Recibe los repositorios para poder usar falsos en los tests.
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { rutasDocs } from './docs.js';
import { manejarErrores } from './errores.js';
import { limitadorLogin, limitadorPublico } from './middleware/limitadores.js';
import { idPeticion } from './middleware/peticion.js';
import { cargarSesion, exigirRol, exigirSesion } from './middleware/sesion.js';
import { crearClienteAsistente, type ClienteAsistente } from './modules/asistente/asistente.cliente.js';
import { crearHerramientas } from './modules/asistente/asistente.herramientas.js';
import type { RepoAcciones } from './modules/asistente/asistente.acciones.repository.js';
import { rutasAsistente } from './modules/asistente/asistente.routes.js';
import { crearServicioAsistente } from './modules/asistente/asistente.service.js';
import type { RepoConversaciones } from './modules/asistente/conversaciones.repository.js';
import { rutasAuth } from './modules/auth/auth.routes.js';
import type { RepoCandidatos } from './modules/candidatos/candidatos.repository.js';
import { rutasCandidatos } from './modules/candidatos/candidatos.routes.js';
import { crearServicioCandidatos } from './modules/candidatos/candidatos.service.js';
import { rutasDashboard } from './modules/dashboard/dashboard.routes.js';
import type { RepoDocumentos } from './modules/documentos/documentos.repository.js';
import { rutasDocumentos } from './modules/documentos/documentos.routes.js';
import { crearServicioDocumentos } from './modules/documentos/documentos.service.js';
import type { RepoDashboard } from './modules/dashboard/dashboard.repository.js';
import type { RepoEstadisticas } from './modules/estadisticas/estadisticas.repository.js';
import { rutasEstadisticas } from './modules/estadisticas/estadisticas.routes.js';
import type { RepoEvaluaciones } from './modules/evaluaciones/evaluaciones.repository.js';
import { crearClienteGraph } from './modules/m365/graph.client.js';
import type { ClienteM365 } from './modules/m365/m365.model.js';
import type { RepoM365 } from './modules/m365/m365.repository.js';
import type { RepoOutbox } from './modules/m365/outbox.repository.js';
import { rutasM365 } from './modules/m365/m365.routes.js';
import { crearServicioM365 } from './modules/m365/m365.service.js';
import type { ServicioM365 } from './modules/m365/m365.service.js';
import { rutasWebhooksGraph } from './modules/m365/webhooks.routes.js';
import type { ServicioSuscripcionesGraph } from './modules/m365/suscripciones.service.js';
import { crearProveedorCorreo } from './modules/notificaciones/notificaciones.proveedor.js';
import type { RepoMensajes } from './modules/notificaciones/notificaciones.repository.js';
import type { RepoPlantillas } from './modules/notificaciones/plantillas.repository.js';
import { crearServicioPlantillas } from './modules/notificaciones/plantillas.service.js';
import { rutasPlantillas } from './modules/notificaciones/plantillas.routes.js';
import { rutasNotificaciones, rutasSoportePublico, rutasWebhookBrevo } from './modules/notificaciones/notificaciones.routes.js';
import { crearServicioNotificaciones } from './modules/notificaciones/notificaciones.service.js';
import type { ServicioNotificaciones } from './modules/notificaciones/notificaciones.service.js';
import { crearServicioS1 } from './modules/s1/s1.service.js';
import type { RepoS1 } from './modules/s1/s1.repository.js';
import { rutasPublicasEmpleos, rutasS1 } from './modules/s1/s1.routes.js';
import { crearServicioAuditoria } from './modules/auditoria/auditoria.service.js';
import type { RepoAuditoria } from './modules/auditoria/auditoria.repository.js';
import { rutasAuditoria } from './modules/auditoria/auditoria.routes.js';
import { crearServicioAvisos } from './modules/avisos/avisos.service.js';
import type { RepoAvisos } from './modules/avisos/avisos.repository.js';
import { rutasAvisos } from './modules/avisos/avisos.routes.js';
import type { RepoExpediente } from './modules/expediente/expediente.repository.js';
import { crearServicioExpediente } from './modules/expediente/expediente.service.js';
import { rutasExpediente } from './modules/expediente/expediente.routes.js';
import type { RepoPortal } from './modules/portal/portal.repository.js';
import { crearServicioPortal } from './modules/portal/portal.service.js';
import { rutasPortalPrivadas, rutasPortalPublicas } from './modules/portal/portal.routes.js';
import { rutasEvaluaciones } from './modules/evaluaciones/evaluaciones.routes.js';
import { crearServicioEvaluaciones } from './modules/evaluaciones/evaluaciones.service.js';
import type { RepoPostulaciones } from './modules/postulaciones/postulaciones.repository.js';
import { rutasPostulaciones, rutasPublicasPostulaciones } from './modules/postulaciones/postulaciones.routes.js';
import { crearServicioPostulaciones } from './modules/postulaciones/postulaciones.service.js';
import type { RepoSolicitudes } from './modules/solicitudes/solicitudes.repository.js';
import { rutasSolicitudes } from './modules/solicitudes/solicitudes.routes.js';
import { crearServicioSolicitudes } from './modules/solicitudes/solicitudes.service.js';
import type { RepoUsuarios } from './modules/usuarios/usuarios.repository.js';
import { rutasUsuarios } from './modules/usuarios/usuarios.routes.js';

export interface Repositorios {
  solicitudes: RepoSolicitudes;
  candidatos: RepoCandidatos;
  usuarios: RepoUsuarios;
  evaluaciones: RepoEvaluaciones;
  dashboard: RepoDashboard;
  estadisticas: RepoEstadisticas;
  postulaciones: RepoPostulaciones;
  documentos: RepoDocumentos;
  conversaciones: RepoConversaciones;
  acciones?: RepoAcciones;
  m365: RepoM365;
  outbox: RepoOutbox;
  mensajes: RepoMensajes;
  plantillas: RepoPlantillas;
  avisos: RepoAvisos;
  s1: RepoS1;
  auditoria: RepoAuditoria;
  expediente: RepoExpediente;
  portal: RepoPortal;
}

export interface OpcionesApp {
  verificarBase?: () => Promise<boolean>;
  asistente?: ClienteAsistente;
  clienteM365?: ClienteM365;
  notificaciones?: ServicioNotificaciones;
  m365?: ServicioM365;
  suscripciones?: ServicioSuscripcionesGraph;
}

// El token del portal va en la URL: no debe quedar en los logs.
export function rutaParaLog(ruta: string): string {
  return /^\/api\/public\/mi-postulacion\//i.test(ruta) ? '/api/public/mi-postulacion/:token' : ruta;
}

export function crearApp(repos: Repositorios, opciones: OpcionesApp = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Escapa <, > y & en las respuestas JSON para reducir el riesgo de XSS.
  app.set('json escape', true);

  app.set('trust proxy', config.trustProxy.length ? config.trustProxy : false);

  app.use(helmet());
  app.use(idPeticion);

  // Solo se habilita CORS si hay orígenes configurados. En producción el
  // frontend y la API comparten dominio, así que no se necesitan cabeceras CORS.
  if (config.corsOrigenes.length > 0) {
    app.use(
      cors({
        origin: (origen, callback) => {
          if (!origen || config.corsOrigenes.includes(origen)) return callback(null, true);
          return callback(null, false);
        },
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'x-usuario-id', 'x-nombre-archivo', 'x-mime'],
        maxAge: 86400,
      }),
    );
  }

  // El CV del portal público viaja en base64; el resto de rutas mantiene el límite chico.
  const jsonChico = express.json({ limit: '100kb' });
  const jsonCv = express.json({ limit: '7mb' });
  app.use((req, res, next) => (req.method === 'POST' && req.path === '/api/public/postulaciones' ? jsonCv : jsonChico)(req, res, next));

  // Graph valida este endpoint sin sesión; el clientState se verifica en el servicio.
  if (opciones.suscripciones) {
    app.use('/api/webhooks/graph', rutasWebhooksGraph(opciones.suscripciones));
  }
  // Brevo firma con token en la URL: no hay sesión de usuario.
  app.use('/api/webhooks/brevo', rutasWebhookBrevo({ repo: repos.mensajes, token: config.brevoWebhookToken }));

  // Log mínimo para `kubectl logs`. Se omiten los health checks para no llenar
  // el log con las probes de Kubernetes.
  if (config.nodeEnv !== 'test') {
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/salud')) return next();
      const inicio = Date.now();
      res.on('finish', () => {
        console.log(`${req.method} ${rutaParaLog(req.path)} ${res.statusCode} ${Date.now() - inicio}ms ${res.locals.requestId}`);
      });
      next();
    });
  }

  app.get('/api/salud', (_req, res) => {
    res.json({ ok: true, servicio: 'aquachile-api' });
  });

  app.get('/api/salud/ready', async (_req, res) => {
    const baseOk = await (opciones.verificarBase ?? (async () => true))();
    if (!baseOk) {
      res.status(503).json({ ok: false, error: 'Base de datos no disponible' });
      return;
    }
    res.json({ ok: true, base: 'ok' });
  });

  // Documentación interactiva, pública y sin sesión.
  app.use('/api', rutasDocs());

  app.use(cargarSesion(repos.usuarios));

  const clienteAsistente =
    opciones.asistente ??
    crearClienteAsistente({
      url: config.asistenteUrl,
      token: config.asistenteToken,
      timeoutMs: config.asistenteTimeoutMs,
      nodeEnv: config.nodeEnv,
    });

  const clienteM365 =
    opciones.clienteM365 ??
    crearClienteGraph({
      tenantId: config.azureTenantId,
      clientId: config.azureClientId,
      clientSecret: config.azureClientSecret,
    });

  const notificaciones = opciones.notificaciones ?? crearServicioNotificaciones({
    repo: repos.mensajes,
    proveedor: crearProveedorCorreo({
      apiKey: config.mailApiKey,
      dominio: config.mailDominio,
      replyTo: config.mailReplyTo,
      timeoutMs: config.mailTimeoutMs,
      enviarReal: config.mailEnviarReal,
    }),
    maxDiario: config.mailMaxDiario,
    solicitudes: repos.solicitudes,
    plantillas: repos.plantillas,
    bloquearDominiosDePrueba: config.esProduccion,
  });
  const auditoria = crearServicioAuditoria(repos.auditoria);
  const avisos = crearServicioAvisos({
    repo: repos.avisos,
    usuarios: repos.usuarios,
    notificaciones,
    appUrl: config.appUrl,
  });
  const s1 = crearServicioS1(repos.s1, auditoria);
  const expediente = crearServicioExpediente(repos.expediente, auditoria);
  const portal = crearServicioPortal(repos.portal);

  const servicioM365 = opciones.m365 ?? crearServicioM365({
    repo: repos.m365,
    outbox: repos.outbox,
    solicitudes: repos.solicitudes,
    candidatos: repos.candidatos,
    documentos: repos.documentos,
    evaluaciones: repos.evaluaciones,
    cliente: clienteM365,
    asistente: clienteAsistente,
    notificaciones,
    avisos,
    auditoria,
    usuarios: repos.usuarios,
    preguntasCargo: (cargo, familia) => repos.s1.preguntasAprobadas(cargo, familia),
    credencialesConfiguradas: Boolean(
      config.azureTenantId && config.azureClientId && config.azureClientSecret,
    ),
    organizadorCorreo: config.mailOrganizador,
  });

  const servicioDocumentos = crearServicioDocumentos({
    documentos: repos.documentos,
    solicitudes: repos.solicitudes,
    cliente: clienteM365,
    workspace: repos.m365,
    auditoria,
  });
  const servicioSolicitudes = crearServicioSolicitudes({
    ...repos,
    notificaciones,
    avisos,
    auditoria,
    m365: servicioM365,
    organizadorCorreo: config.mailOrganizador,
  });
  const servicioEvaluaciones = crearServicioEvaluaciones({ ...repos, notificaciones, auditoria });
  const servicioPostulaciones = crearServicioPostulaciones({
    ...repos,
    documentos: servicioDocumentos,
    notificaciones,
    avisos,
    auditoria,
    m365: servicioM365,
    portal,
    appUrl: config.appUrl,
  });
  const herramientasAsistente = repos.acciones
    ? crearHerramientas({
        solicitudes: servicioSolicitudes,
        postulaciones: servicioPostulaciones,
        candidatos: repos.candidatos,
        documentos: servicioDocumentos,
        m365: servicioM365,
        notificaciones,
        usuarios: repos.usuarios,
        expediente,
        dashboard: repos.dashboard,
      })
    : undefined;
  const servicioAsistente = crearServicioAsistente({
    solicitudes: repos.solicitudes,
    candidatos: repos.candidatos,
    documentos: repos.documentos,
    conversaciones: repos.conversaciones,
    cliente: clienteAsistente,
    acciones: repos.acciones,
    herramientas: herramientasAsistente,
    auditoria,
    avisos,
  });

  app.use('/api/asistente', rutasAsistente(servicioAsistente));
  app.use('/api/auth', limitadorLogin, rutasAuth(repos.usuarios));
  app.use('/api/public/postulaciones', limitadorPublico, rutasPublicasPostulaciones(servicioPostulaciones));
  app.use('/api/public/empleos', limitadorPublico, rutasPublicasEmpleos(s1));
  app.use('/api/public/mi-postulacion', limitadorPublico, rutasPortalPublicas(portal));
  app.use('/api/public/soporte', limitadorPublico, rutasSoportePublico({ servicio: notificaciones, destinatario: config.mailReplyTo }));
  app.use('/api', rutasDocumentos(servicioDocumentos));
  app.use('/api', rutasS1(s1));
  app.use('/api', rutasPortalPrivadas(portal));
  app.use('/api/candidatos', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), rutasExpediente(expediente));
  app.use('/api/auditoria', exigirRol('admin', 'jefatura'), rutasAuditoria(repos.auditoria));
  app.use('/api/usuarios', exigirSesion, rutasUsuarios(repos.usuarios));
  app.use('/api/candidatos', exigirSesion, rutasCandidatos(crearServicioCandidatos(repos.candidatos)));
  app.use('/api/solicitudes', exigirSesion, rutasSolicitudes(servicioSolicitudes));
  app.use('/api/evaluaciones', exigirSesion, rutasEvaluaciones(servicioEvaluaciones));
  app.use('/api/dashboard', exigirSesion, rutasDashboard(repos.dashboard));
  app.use('/api/estadisticas', exigirSesion, rutasEstadisticas(repos.estadisticas));
  app.use('/api/postulaciones', exigirSesion, rutasPostulaciones(servicioPostulaciones));
  app.use('/api/notificaciones', exigirSesion, rutasNotificaciones(notificaciones));
  app.use('/api/avisos', exigirSesion, rutasAvisos(avisos));
  app.use('/api/plantillas', rutasPlantillas(crearServicioPlantillas(repos.plantillas)));
  app.use('/api/m365', exigirSesion, rutasM365(servicioM365));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
  });
  app.use(manejarErrores);
  return app;
}
