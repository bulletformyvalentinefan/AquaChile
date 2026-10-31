import { crearApp } from './app.js';
import { config } from './config.js';
import { consultar } from './db.js';
import { crearRepoCandidatos } from './modules/candidatos/candidatos.repository.js';
import { crearRepoDashboard } from './modules/dashboard/dashboard.repository.js';
import { crearRepoEvaluaciones } from './modules/evaluaciones/evaluaciones.repository.js';
import { crearRepoPostulaciones } from './modules/postulaciones/postulaciones.repository.js';
import { crearRepoSolicitudes } from './modules/solicitudes/solicitudes.repository.js';
import { crearRepoUsuarios } from './modules/usuarios/usuarios.repository.js';

const app = crearApp({
  solicitudes: crearRepoSolicitudes(consultar),
  candidatos: crearRepoCandidatos(consultar),
  usuarios: crearRepoUsuarios(consultar),
  evaluaciones: crearRepoEvaluaciones(consultar),
  dashboard: crearRepoDashboard(consultar),
  postulaciones: crearRepoPostulaciones(consultar),
});

app.listen(config.port, () => {
  console.log(`API escuchando en http://localhost:${config.port}`);
  if (!config.databaseUrl) console.warn('⚠ Falta DATABASE_URL en backend/.env: las consultas a la base fallarán.');
});
