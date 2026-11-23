// Prueba local del flujo de prompt contra el LLM configurado.
// Uso: pnpm --filter asistente probar:prompt
// Lee asistente/.env; no imprime claves.
import 'dotenv/config';
import { config, llmConfigurado } from '../src/config.js';
import { generar } from '../src/llm.js';
import { construirMensajes } from '../src/prompt.js';
import type { PerfilSeguro } from '../src/tipos.js';

const perfil: PerfilSeguro = {
  cargo: 'Técnico Mantenimiento Proceso',
  familiaCargo: 'Técnico B C',
  estado: 'En proceso',
  responsable: 'Camila Fuentes',
  observaciones: 'Postulación ficticia para probar el flujo de Salmi.',
  cv: 'Cinco años en mantención preventiva y correctiva de equipos industriales. Certificación en soldadura y trabajos en altura. Registro de fallas y coordinación con turnos.',
  documentos: '- cv: CV ficticio.pdf\n- informe: Informe - Persona Ficticia.xlsx\n- transcripcion: transcripcion.vtt',
  descartado: [],
  inyeccionDetectada: false,
};

async function probar(nombre: string, mensaje: string, conPerfil: boolean) {
  const mensajes = construirMensajes({
    modo: 'interno',
    mensaje,
    historial: [],
    ...(conPerfil ? { perfil } : {}),
    maxHistorialTurnos: config.maxHistorialTurnos,
    maxContextChars: config.maxContextChars,
  });

  const inicio = Date.now();
  const { texto, modelo } = await generar(mensajes, { sesion: `prueba-${nombre}` });
  const ms = Date.now() - inicio;

  console.log(`\n=== ${nombre} (${modelo}, ${ms} ms) ===`);
  console.log(texto);
}

if (!llmConfigurado()) {
  console.error('No hay clave de LLM configurada. Revisa asistente/.env.');
  process.exit(1);
}

console.log(`Cadena configurada: ${config.llmCadena}`);

await probar('general', '¿Cómo creo una solicitud y qué documentos se suben?', false);
await probar(
  'contexto',
  'Resume la experiencia de esta persona y propone 3 preguntas de entrevista para el cargo.',
  true,
);
