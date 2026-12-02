// Borradores del chat: el hilo vive en la base, pero el texto sin enviar debe
// sobrevivir a la navegación entre secciones.
import { useEffect, useRef, useState } from 'react';
import type { ContextoConversacion } from '../../lib/tiposAsistente';

type Borradores = Record<string, string>;

const CLAVE_BORRADORES = 'aquachile.asistente.borradores';
const CLAVE_CONTEXTO = 'aquachile.asistente.borradorContexto';

function claveUsuario(usuarioId: string, base: string): string {
  return `${base}.${usuarioId}`;
}

function leerMapa(usuarioId: string): Borradores {
  try {
    const crudo = sessionStorage.getItem(claveUsuario(usuarioId, CLAVE_BORRADORES));
    if (!crudo) return {};
    const datos = JSON.parse(crudo) as unknown;
    return datos && typeof datos === 'object' && !Array.isArray(datos) ? (datos as Borradores) : {};
  } catch {
    return {};
  }
}

function guardarMapa(usuarioId: string, mapa: Borradores): void {
  try {
    sessionStorage.setItem(claveUsuario(usuarioId, CLAVE_BORRADORES), JSON.stringify(mapa));
  } catch {
    // sessionStorage puede no estar disponible; el chat sigue funcionando.
  }
}

export function leerBorrador(usuarioId: string | undefined, contexto: string): string {
  if (!usuarioId) return '';
  return leerMapa(usuarioId)[contexto] ?? '';
}

export function borrarBorrador(usuarioId: string | undefined, contexto: string): void {
  if (!usuarioId) return;
  const mapa = leerMapa(usuarioId);
  delete mapa[contexto];
  guardarMapa(usuarioId, mapa);
}

export function guardarContextoBorrador(usuarioId: string | undefined, contexto: ContextoConversacion): void {
  if (!usuarioId) return;
  try {
    sessionStorage.setItem(claveUsuario(usuarioId, CLAVE_CONTEXTO), JSON.stringify(contexto));
  } catch {
    // Sin sessionStorage el borrador sigue en memoria mientras no se navegue.
  }
}

export function leerContextoBorrador(usuarioId: string | undefined): ContextoConversacion | null {
  if (!usuarioId) return null;
  try {
    const crudo = sessionStorage.getItem(claveUsuario(usuarioId, CLAVE_CONTEXTO));
    if (!crudo) return null;
    const datos = JSON.parse(crudo) as ContextoConversacion;
    return datos && typeof datos === 'object' && typeof datos.tipo === 'string' ? datos : null;
  } catch {
    return null;
  }
}

export function borrarContextoBorrador(usuarioId: string | undefined): void {
  if (!usuarioId) return;
  try {
    sessionStorage.removeItem(claveUsuario(usuarioId, CLAVE_CONTEXTO));
  } catch {
    // Nada que limpiar.
  }
}

export function useBorrador(usuarioId: string | undefined, contexto: string) {
  const [texto, setTexto] = useState('');
  const mapa = useRef<Borradores>({});
  const claveActual = useRef(contexto);
  const textoRef = useRef('');
  const usuarioRef = useRef<string | undefined>(usuarioId);

  // Al cambiar de hilo: guarda el texto anterior y carga el del hilo nuevo.
  useEffect(() => {
    if (!usuarioId) return;
    if (usuarioRef.current !== usuarioId) {
      usuarioRef.current = usuarioId;
      mapa.current = leerMapa(usuarioId);
      claveActual.current = contexto;
      const inicial = mapa.current[contexto] ?? '';
      textoRef.current = inicial;
      setTexto(inicial);
      return;
    }
    mapa.current = leerMapa(usuarioId);
    if (claveActual.current !== contexto) {
      mapa.current[claveActual.current] = textoRef.current;
    }
    claveActual.current = contexto;
    const siguiente = mapa.current[contexto] ?? '';
    textoRef.current = siguiente;
    setTexto(siguiente);
    guardarMapa(usuarioId, mapa.current);
  }, [usuarioId, contexto]);

  // Guarda en cada cambio para que una navegación inmediata no pierda el texto.
  useEffect(() => {
    textoRef.current = texto;
    if (!usuarioId) return;
    const actual = leerMapa(usuarioId);
    actual[claveActual.current] = texto;
    guardarMapa(usuarioId, actual);
  }, [texto, usuarioId]);

  // Guarda al desmontar, incluso si el último cambio no alcanzó a renderizar.
  useEffect(() => () => {
    if (!usuarioId) return;
    const actual = leerMapa(usuarioId);
    actual[claveActual.current] = textoRef.current;
    guardarMapa(usuarioId, actual);
  }, [usuarioId]);

  function limpiar(): void {
    setTexto('');
    textoRef.current = '';
    if (!usuarioId) return;
    const actual = leerMapa(usuarioId);
    delete actual[claveActual.current];
    guardarMapa(usuarioId, actual);
  }

  return { texto, setTexto, limpiar };
}
