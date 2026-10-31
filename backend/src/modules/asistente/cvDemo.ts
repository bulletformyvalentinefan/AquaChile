// CV sintético de demostración. No contiene datos reales.
// Se usa mientras no exista extracción de texto de CV en la base.
// El sanitizador del pod elimina nombre, contacto e identificadores antes del LLM.

export const SOLICITUD_DEMO_LUCAS = '20000000-0000-4000-8000-000000000003';

const CV_DEMO: Record<string, string> = {
  [SOLICITUD_DEMO_LUCAS]: `Datos personales
Nombre: Lucas Prueba
Correo: lucas.prueba@correo.test
Teléfono: +56 9 3333 3333
RUT: 12.345.678-9
Dirección: Pasaje Los Aromos 123, Puerto Montt

Experiencia laboral
Técnico de mantención — Planta Calbuco (2023–2026)
- 3 años de experiencia en mantenimiento preventivo y correctivo de equipos industriales.
- Lectura de planos, diagnóstico de fallas y registro de órdenes de trabajo.
- Coordinación con operaciones para detener equipos según protocolo de seguridad.

Formación
Técnico en Mecánica Industrial — Instituto Profesional Demo (2022)

Habilidades
Mantenimiento preventivo, lectura de planos, trabajo en turnos, seguridad industrial.

Referencias
Disponibles a pedido.`,
};

export function obtenerCvDemo(solicitudId: string): string | null {
  return CV_DEMO[solicitudId] ?? null;
}
