// Workspace interno de Salmi: historial de conversaciones por candidato,
// hilo activo y contexto autorizado que el backend arma en cada mensaje.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiAsistente } from '../api/asistente';
import { ErrorApi, mensajeError } from '../api/cliente';
import { Alert, Button, Card, Chip, Empty, PageHeader } from '../components/ui';
import type {
  Conversacion,
  ConversacionDetalle,
  MensajeConversacion,
} from '../lib/tiposAsistente';
import { useCarga } from '../lib/useCarga';

const FALLBACK_INTERNO =
  'El asistente no está disponible en este momento. Puedes revisar la ficha y las observaciones directamente, o intentar nuevamente en unos minutos.';

const SUGERENCIAS = ['Resume la experiencia', 'Brechas frente al cargo', 'Sugiere 5 preguntas de entrevista'];

function fecha(valor: string): string {
  return new Date(valor).toLocaleDateString('es-CL', { day: '2-digit', month: 'short' });
}

function nuevoIdLocal(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function AsistentePage() {
  const [params, setParams] = useSearchParams();
  const { datos: lista, recargar } = useCarga(() => apiAsistente.conversaciones(), []);
  const [detalle, setDetalle] = useState<ConversacionDetalle | null>(null);
  const [entrada, setEntrada] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enfocado, setEnfocado] = useState(false);
  const pedido = useRef(0);
  const finRef = useRef<HTMLDivElement>(null);

  const consulta = params.toString();

  async function seleccionar(id: string) {
    const actual = ++pedido.current;
    setError(null);
    try {
      const datos = await apiAsistente.obtenerConversacion(id);
      if (actual === pedido.current) setDetalle(datos);
    } catch (e) {
      if (actual === pedido.current) setError(mensajeError(e));
    }
  }

  // Entrar desde una ficha o carpeta abre (o reutiliza) el hilo de ese contexto.
  useEffect(() => {
    const solicitudId = params.get('solicitud') ?? undefined;
    const candidatoId = params.get('candidato') ?? undefined;
    if (!solicitudId && !candidatoId) return;

    let vigente = true;
    const actual = ++pedido.current;
    (async () => {
      try {
        const datos = await apiAsistente.abrirConversacion({ solicitudId, candidatoId });
        if (!vigente || actual !== pedido.current) return;
        setDetalle(datos);
        setParams({}, { replace: true });
        void recargar();
      } catch (e) {
        if (vigente && actual === pedido.current) setError(mensajeError(e));
      }
    })();
    return () => {
      vigente = false;
    };
    // `params` se lee por valor; `consulta` evita repetir la apertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consulta]);

  // Sin contexto explícito, retoma el hilo más reciente.
  useEffect(() => {
    if (detalle || !lista?.length || params.get('solicitud') || params.get('candidato')) return;
    void seleccionar(lista[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lista, detalle]);

  useEffect(() => {
    finRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [detalle?.mensajes.length, enviando]);

  async function nueva() {
    const actual = ++pedido.current;
    setError(null);
    try {
      const contexto = detalle?.contexto;
      const datos = await apiAsistente.abrirConversacion({
        nueva: true,
        ...(contexto?.tipo === 'solicitud' && contexto.id ? { solicitudId: contexto.id } : {}),
        ...(contexto?.tipo === 'candidato' && contexto.id ? { candidatoId: contexto.id } : {}),
      });
      if (actual === pedido.current) setDetalle(datos);
      setEntrada('');
      await recargar();
    } catch (e) {
      if (actual === pedido.current) setError(mensajeError(e));
    }
  }

  async function enviar(texto: string) {
    const limpio = texto.trim();
    if (!limpio || enviando || !detalle) return;

    const conversacionId = detalle.conversacion.id;
    const temporal: MensajeConversacion = {
      id: `local-${nuevoIdLocal()}`,
      conversacionId,
      rol: 'usuario',
      texto: limpio,
      aviso: null,
      modelo: null,
      creadoEn: new Date().toISOString(),
    };

    setDetalle((d) => (d ? { ...d, mensajes: [...d.mensajes, temporal] } : d));
    setEntrada('');
    setError(null);
    setEnviando(true);

    try {
      const respuesta = await apiAsistente.enviarMensaje(conversacionId, limpio);
      setDetalle((d) => {
        if (!d || d.conversacion.id !== conversacionId) return d;
        return {
          ...d,
          mensajes: [
            ...d.mensajes.filter((m) => m.id !== temporal.id),
            respuesta.mensajeUsuario,
            respuesta.mensajeAsistente,
          ],
        };
