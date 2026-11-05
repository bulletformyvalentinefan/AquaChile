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
      });
      void recargar();
    } catch (e) {
      if (e instanceof ErrorApi && (e.status === 429 || e.status === 503)) {
        const aviso = e.status === 429 ? 'Límite de uso alcanzado.' : 'Asistente no disponible.';
        setDetalle((d) =>
          d
            ? {
                ...d,
                mensajes: [
                  ...d.mensajes,
                  {
                    id: `local-${nuevoIdLocal()}`,
                    conversacionId,
                    rol: 'asistente',
                    texto: FALLBACK_INTERNO,
                    aviso,
                    modelo: null,
                    creadoEn: new Date().toISOString(),
                  },
                ],
              }
            : d,
        );
      } else {
        setError(mensajeError(e));
      }
    } finally {
      setEnviando(false);
    }
  }

  async function archivar() {
    if (!detalle) return;
    const actual = ++pedido.current;
    try {
      await apiAsistente.archivarConversacion(detalle.conversacion.id);
      if (actual === pedido.current) setDetalle(null);
      await recargar();
    } catch (e) {
      if (actual === pedido.current) setError(mensajeError(e));
    }
  }

  const activaId = detalle?.conversacion.id;
  const contexto = detalle?.contexto;
  const columnas = enfocado
    ? 'grid gap-4 items-start'
    : 'grid gap-4 items-start lg:grid-cols-[250px_minmax(0,1fr)_280px]';

  return (
    <div>
      <PageHeader
        title="Asistente"
        subtitle="Salmi lee el CV y los archivos de la carpeta que tengas abierta."
        actions={
          <div className="flex gap-2">
            <Button variant="ghost" sm onClick={() => setEnfocado((v) => !v)}>
              {enfocado ? 'Ver historial' : 'Pantalla completa'}
            </Button>
            <Button sm onClick={() => void nueva()}>
              Nueva conversación
            </Button>
          </div>
        }
      />

      {error && <Alert tone="err">{error}</Alert>}

      <div className={columnas}>
        {!enfocado && (
          <Card className="p-3">
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <h2 className="text-[13px] font-semibold">Conversaciones</h2>
              <Chip>{lista?.length ?? 0}</Chip>
            </div>
            {!lista?.length && <Empty>Aún no tienes conversaciones.</Empty>}
            <div className="max-h-[520px] overflow-y-auto">
              {lista?.map((c) => (
                <BotonConversacion
                  key={c.id}
                  conversacion={c}
                  activa={c.id === activaId}
                  onClick={() => void seleccionar(c.id)}
                />
              ))}
            </div>
          </Card>
        )}

        <section className="flex min-h-[520px] flex-col overflow-hidden rounded-xl border border-line bg-paper lg:h-[calc(100vh-220px)]">
          {!detalle ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <div className="max-w-md text-center">
                <h2 className="text-base font-semibold">Elige una conversación</h2>
                <p className="mt-2 text-[13px] text-muted">
                  Abre una carpeta o una ficha y usa “Abrir en Salmi” para conversar con el CV y los archivos de esa persona.
                </p>
              </div>
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-3.5">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-ink">{detalle.conversacion.titulo}</h2>
                  <p className="mt-0.5 truncate text-[12px] text-muted">
                    Contexto: {contexto?.etiqueta ?? 'sin candidato'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button variant="ghost" sm onClick={() => setEnfocado((v) => !v)}>
                    {enfocado ? 'Salir de pantalla completa' : 'Ampliar'}
                  </Button>
                  <Button variant="ghost" sm onClick={() => void archivar()}>
                    Archivar
                  </Button>
                </div>
              </header>

              <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5">
                {detalle.mensajes.length === 0 && (
                  <div className="space-y-3">
                    <p className="text-[13px] text-muted">
                      Pregunta por la experiencia, las brechas o pide preguntas de entrevista.
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {SUGERENCIAS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => void enviar(s)}
                          className="rounded-full border border-line bg-paper px-2.5 py-1.5 text-left text-[11px] text-ink transition hover:border-ink hover:bg-surface"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <Button sm onClick={() => void enviar('Prepara 8 preguntas de entrevista basadas en el CV y los archivos de esta carpeta.')}>
                      Preparar preguntas de entrevista
