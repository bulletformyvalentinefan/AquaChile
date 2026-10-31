import { crearApp } from './app.js';
import { config } from './config.js';

const app = crearApp();
const server = app.listen(config.port, '0.0.0.0', () => {
  console.log(`Asistente escuchando en 0.0.0.0:${config.port} (${config.nodeEnv}, modo ${config.modo})`);
  if (!config.groqApiKey && !config.openrouterApiKey) {
    console.warn('⚠ Sin claves de LLM: /chat responderá 503 hasta configurar GROQ_API_KEY u OPENROUTER_API_KEY.');
  }
});

let cerrando = false;

function cerrar(senal: string): void {
  if (cerrando) return;
  cerrando = true;
  console.log(`Recibido ${senal}: cerrando asistente...`);

  const forzar = setTimeout(() => {
    console.error('No se pudo cerrar a tiempo; saliendo de forma forzada.');
    process.exit(1);
  }, 10_000);
  forzar.unref();

  server.close(() => {
    clearTimeout(forzar);
    process.exit(0);
  });
  server.closeIdleConnections?.();
}

process.on('SIGTERM', () => cerrar('SIGTERM'));
process.on('SIGINT', () => cerrar('SIGINT'));

process.on('unhandledRejection', (motivo) => {
  console.error('Promesa rechazada sin manejar:', motivo);
});

process.on('uncaughtException', (error) => {
  console.error('Excepción no controlada:', error);
  cerrar('uncaughtException');
});
