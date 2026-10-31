// Aplicación Express. Recibe los repositorios para poder usar falsos en los tests.
import cors from 'cors';
import express from 'express';
import { config } from './config.js';
import { manejarErrores } from './errores.js';
import { cargarSesion, exigirSesion } from './middleware/sesion.js';
import { rutasAuth } from './modules/auth/auth.routes.js';
import type { RepoCandidatos } from './modules/candidatos/candidatos.repository.js';
import { rutasCandidatos } from './modules/candidatos/candidatos.routes.js';
import { crearServicioCandidatos } from './modules/candidatos/candidatos.service.js';
import { rutasDashboard } from './modules/dashboard/dashboard.routes.js';
import type { RepoDashboard } from './modules/dashboard/dashboard.repository.js';
import type { RepoEvaluaciones } from './modules/evaluaciones/evaluaciones.repository.js';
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
  postulaciones: RepoPostulaciones;
}

export function crearApp(repos: Repositorios) {
  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());
  app.use(cargarSesion(repos.usuarios));

  app.get('/api/salud', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/api/auth', rutasAuth(repos.usuarios));
  app.use('/api/public/postulaciones', rutasPublicasPostulaciones(crearServicioPostulaciones(repos)));
  app.use('/api/usuarios', exigirSesion, rutasUsuarios(repos.usuarios));
  app.use('/api/candidatos', exigirSesion, rutasCandidatos(crearServicioCandidatos(repos.candidatos)));
  app.use('/api/solicitudes', exigirSesion, rutasSolicitudes(crearServicioSolicitudes(repos)));
  app.use('/api/evaluaciones', exigirSesion, rutasEvaluaciones(crearServicioEvaluaciones(repos)));
  app.use('/api/dashboard', exigirSesion, rutasDashboard(repos.dashboard));
  app.use('/api/postulaciones', exigirSesion, rutasPostulaciones(crearServicioPostulaciones(repos)));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
  });
  app.use(manejarErrores);
  return app;
}
