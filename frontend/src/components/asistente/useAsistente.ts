import { useEffect, useRef, useState } from 'react';
import { apiAsistente } from '../../api/asistente';
import { ErrorApi, mensajeError } from '../../api/cliente';
import type { ContextoAsistente, MensajeAsistente, ModoAsistente } from '../../lib/tiposAsistente';

const MAX_MENSAJES = 20;

const FALLBACK_PUBLICO =
  'Alcanzaste el límite de consultas del asistente o el servicio no está disponible. Mientras tanto, puedes revisar las vacantes y postular en /postular o en https://trabajos.aquachile.com.';
const FALLBACK_INTERNO =
  'El asistente no está disponible en este momento. Puedes revisar la ficha y las observaciones directamente, o intentar nuevamente en unos minutos.';

function clave(modo: ModoAsistente, contexto: ContextoAsistente): string {
  return `asistente:${modo}:${contexto.solicitudId ?? contexto.candidatoId ?? 'general'}`;
}

function leer(claveGuardada: string): MensajeAsistente[] {
  try {
    const crudo = sessionStorage.getItem(claveGuardada);
    if (!crudo) return [];
    const datos = JSON.parse(crudo) as unknown;
    if (!Array.isArray(datos)) return [];
    return datos
      .filter(
        (m): m is MensajeAsistente =>
          typeof m === 'object' &&
          m !== null &&
          'id' in m &&
          'rol' in m &&
          'texto' in m &&
          (m.rol === 'usuario' || m.rol === 'asistente') &&
          typeof m.texto === 'string',
      )
      .slice(-MAX_MENSAJES);
  } catch {
    return [];
  }
}

function guardar(claveGuardada: string, mensajes: MensajeAsistente[]) {
  try {
    sessionStorage.setItem(claveGuardada, JSON.stringify(mensajes.slice(-MAX_MENSAJES)));
  } catch {
    // sessionStorage puede no estar disponible; el chat sigue funcionando.
  }
}

function nuevoId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function useAsistente({ modo, contexto }: { modo: ModoAsistente; contexto: ContextoAsistente }) {
  const [mensajes, setMensajes] = useState<MensajeAsistente[]>(() => leer(clave(modo, contexto)));
  const [entrada, setEntrada] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const claveActual = useRef(clave(modo, contexto));

  useEffect(() => {
    const nueva = clave(modo, contexto);
    if (nueva === claveActual.current) return;
    claveActual.current = nueva;
    setMensajes(leer(nueva));
    setError(null);
  }, [modo, contexto]);

  useEffect(() => {
    guardar(claveActual.current, mensajes);
  }, [mensajes]);

  async function enviar(texto: string) {
    const limpio = texto.trim();
    if (!limpio || enviando) return;

    const clavePeticion = claveActual.current;
    const historial = mensajes;
    const usuario: MensajeAsistente = { id: nuevoId(), rol: 'usuario', texto: limpio };

    setMensajes((previos) => [...previos, usuario].slice(-MAX_MENSAJES));
    setEntrada('');
    setError(null);
    setEnviando(true);

    try {
      const respuesta =
        modo === 'publico'
          ? await apiAsistente.publico(limpio, historial)
          : await apiAsistente.interno(limpio, historial, contexto);

      // Si la ficha cambió mientras respondía, no contaminamos otra conversación.
      if (clavePeticion !== claveActual.current) return;

      setMensajes((previos) =>
        [
          ...previos,
          {
            id: nuevoId(),
            rol: 'asistente' as const,
            texto: respuesta.respuesta,
            ...(respuesta.aviso ? { aviso: respuesta.aviso } : {}),
          },
        ].slice(-MAX_MENSAJES),
      );
    } catch (e) {
      if (clavePeticion !== claveActual.current) return;

      // Fallback determinístico: no dejamos al usuario sin respuesta cuando
      // se agota la cuota o el proveedor está caído.
      if (e instanceof ErrorApi && (e.status === 429 || e.status === 503)) {
        setMensajes((previos) =>
          [
            ...previos,
            {
              id: nuevoId(),
              rol: 'asistente' as const,
              texto: modo === 'publico' ? FALLBACK_PUBLICO : FALLBACK_INTERNO,
              aviso: e.status === 429 ? 'Límite de uso alcanzado.' : 'Asistente no disponible.',
            },
          ].slice(-MAX_MENSAJES),
        );
        return;
      }

      setError(mensajeError(e));
    } finally {
      setEnviando(false);
    }
  }

  function limpiar() {
    setMensajes([]);
    setError(null);
    try {
      sessionStorage.removeItem(claveActual.current);
    } catch {
      // sin sessionStorage no hay nada que limpiar
    }
  }

  return { mensajes, entrada, setEntrada, enviando, error, enviar, limpiar };
}
