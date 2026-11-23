// Monitor acotado del flujo local. Revisa salud de pod/API y errores en logs.
// Uso: node scripts/monitor-flujo.mjs [segundos]
import { existsSync, readFileSync } from 'node:fs';

const duracion = Number(process.argv[2] ?? 300) * 1000;
if (!Number.isFinite(duracion) || duracion <= 0) {
  console.error('Uso: node scripts/monitor-flujo.mjs [segundos > 0]');
  process.exit(2);
}
const objetivos = [
  { nombre: 'pod-asistente', url: 'http://localhost:8080/salud/ready' },
  { nombre: 'api-local', url: 'http://localhost:3000/api/salud' },
  { nombre: 'api-demo', url: 'https://aquachile.plop.blog/api/salud' },
];
const logs = ['/tmp/opencode/asistente.log', '/tmp/opencode/backend.log'];
const posiciones = new Map(logs.map((archivo) => [
  archivo,
  existsSync(archivo) ? readFileSync(archivo, 'utf8').length : 0,
]));
const errores = [];
const inicio = Date.now();

async function revisar() {
  for (const objetivo of objetivos) {
    try {
      const r = await fetch(objetivo.url, { signal: AbortSignal.timeout(5000) });
      if (!r.ok) {
        errores.push({ fecha: new Date().toISOString(), objetivo: objetivo.nombre, error: `HTTP ${r.status}` });
      }
    } catch (error) {
      errores.push({
        fecha: new Date().toISOString(),
        objetivo: objetivo.nombre,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  for (const archivo of logs) {
    if (!existsSync(archivo)) continue;
    const texto = readFileSync(archivo, 'utf8');
    const desde = posiciones.get(archivo) ?? 0;
    const nuevo = texto.length >= desde ? texto.slice(desde) : texto;
    posiciones.set(archivo, texto.length);
    const lineas = nuevo
      .split('\n')
      .filter((linea) => /(ERROR|Unhandled|Error interno|ERR_)/i.test(linea))
      .slice(-3);
    for (const linea of lineas) {
      errores.push({
        fecha: new Date().toISOString(),
        objetivo: archivo,
        error: linea.trim().slice(0, 300),
      });
    }
  }

  console.log(`[${new Date().toISOString()}] revisión ok · errores acumulados=${errores.length}`);
}

const timer = setInterval(() => {
  if (Date.now() - inicio >= duracion) {
    clearInterval(timer);
    console.log('\nREPORTE DEL MONITOR');
    console.log(errores.length ? JSON.stringify(errores.slice(-50), null, 2) : 'Sin errores detectados.');
    process.exit(errores.length ? 1 : 0);
  }
  void revisar();
}, 10_000);

void revisar();
