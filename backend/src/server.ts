import { crearApp } from './app.js';
import { config } from './config.js';
import { cerrarPool, consultar, verificarBase } from './db.js';
import { crearRepoCandidatos } from './modules/candidatos/candidatos.repository.js';
import { crearRepoDashboard } from './modules/dashboard/dashboard.repository.js';
import { crearRepoEvaluaciones } from './modules/evaluaciones/evaluaciones.repository.js';
import { crearRepoNotas } from './modules/notas/notas.repository.js';
import { crearRepoReportes } from './modules/reportes/reportes.repository.js';
import { crearRepoPostulaciones } from './modules/postulaciones/postulaciones.repository.js';
import { crearRepoSolicitudes } from './modules/solicitudes/solicitudes.repository.js';
import { crearRepoUsuarios } from './modules/usuarios/usuarios.repository.js';

const notas = crearRepoNotas(config.mongodbUri, config.mongodbDb);

const app = crearApp(
  {
    solicitudes: crearRepoSolicitudes(consultar),
    candidatos: crearRepoCandidatos(consultar),
    usuarios: crearRepoUsuarios(consultar),
    evaluaciones: crearRepoEvaluaciones(consultar),
    dashboard: crearRepoDashboard(consultar),
    postulaciones: crearRepoPostulaciones(consultar),
    reportes: crearRepoReportes(consultar),
    notas,
  },
  { verificarBase },
);

const server = app.listen(config.port, '0.0.0.0', () => {
  console.log(`API escuchando en 0.0.0.0:${config.port} (${config.nodeEnv})`);
  if (!config.databaseUrl) {
    console.warn('⚠ Falta DATABASE_URL: las consultas a la base fallarán.');
  }
});

let cerrando = false;

async function cerrar(senal: string): Promise<void> {
  if (cerrando) return;
  cerrando = true;
  console.log(`Recibido ${senal}: cerrando servidor...`);

  const forzar = setTimeout(() => {
    console.error('No se pudo cerrar a tiempo; saliendo de forma forzada.');
    process.exit(1);
  }, 10_000);
  forzar.unref();

  server.close(async () => {
    try {
      await cerrarPool();
      await notas.cerrar();
    } catch (error) {
      console.error('Error cerrando el pool de PostgreSQL:', error);
    } finally {
      clearTimeout(forzar);
      process.exit(0);
    }
  });

  server.closeIdleConnections?.();
}

process.on('SIGTERM', () => void cerrar('SIGTERM'));
process.on('SIGINT', () => void cerrar('SIGINT'));

process.on('unhandledRejection', (motivo) => {
  console.error('Promesa rechazada sin manejar:', motivo);
});

process.on('uncaughtException', (error) => {
  console.error('Excepción no controlada:', error);
  void cerrar('uncaughtException');
});
