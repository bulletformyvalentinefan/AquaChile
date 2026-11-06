// Workspace interno de Salmi: historial de conversaciones por candidato,
// hilo activo y contexto autorizado que el backend arma en cada mensaje.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiAsistente } from '../api/asistente';
import { ErrorApi, mensajeError } from '../api/cliente';
import { Markdown, textoPlano } from '../components/Markdown';
import { Alert, Button, Card, Chip, Empty, PageHeader } from '../components/ui';
import type {
  ContextoConversacion,
  Conversacion,
  ConversacionDetalle,
  MensajeConversacion,
} from '../lib/tiposAsistente';
import { useCarga } from '../lib/useCarga';

const FALLBACK_INTERNO =
  'El asistente no está disponible en este momento. Puedes revisar la ficha y las observaciones directamente, o intentar nuevamente en unos minutos.';

const SUGERENCIAS = ['Resume la experiencia', 'Brechas frente al cargo', 'Sugiere 5 preguntas de entrevista'];

// Formatea una fecha ISO como día y mes abreviado en español.
function fecha(valor: string): string {
  return new Date(valor).toLocaleDateString('es-CL', { day: '2-digit', month: 'short' });
}

// Genera un id local para mensajes optimistas antes de que responda la API.
function nuevoIdLocal(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Espacio de trabajo de Salmi: historial, hilo activo y contexto del candidato.
export function AsistentePage() {
  const [params, setParams] = useSearchParams();
  const { datos: lista, recargar } = useCarga(() => apiAsistente.conversaciones(), []);
  const [detalle, setDetalle] = useState<ConversacionDetalle | null>(null);
  // Contexto sin conversación creada: el hilo nace al enviar el primer mensaje.
  const [borrador, setBorrador] = useState<ContextoConversacion | null>(null);
  const [entrada, setEntrada] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enfocado, setEnfocado] = useState(false);
  const pedido = useRef(0);
  const finRef = useRef<HTMLDivElement>(null);

  const consulta = params.toString();

  // Carga el detalle de una conversación, ignorando respuestas viejas.
  async function seleccionar(id: string) {
    const actual = ++pedido.current;
    setError(null);
    setBorrador(null);
    try {
      const datos = await apiAsistente.obtenerConversacion(id);
      if (actual === pedido.current) setDetalle(datos);
    } catch (e) {
      if (actual === pedido.current) setError(mensajeError(e));
    }
  }

  // Entrar desde una ficha o carpeta abre el hilo si ya existe. Si no existe,
  // se muestra el contexto como borrador y la conversación se crea al enviar.
  useEffect(() => {
    const solicitudId = params.get('solicitud') ?? undefined;
    const candidatoId = params.get('candidato') ?? undefined;
    if (!solicitudId && !candidatoId) return;

    let vigente = true;
    const actual = ++pedido.current;
    (async () => {
      try {
        const preview = await apiAsistente.previsualizarConversacion({ solicitudId, candidatoId });
        if (!vigente || actual !== pedido.current) return;
        setDetalle(
          preview.conversacion
            ? { conversacion: preview.conversacion, mensajes: preview.mensajes, contexto: preview.contexto }
            : null,
        );
        setBorrador(preview.conversacion ? null : preview.contexto);
        setParams({}, { replace: true });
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
    if (detalle || borrador || !lista?.length || params.get('solicitud') || params.get('candidato')) return;
    void seleccionar(lista[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lista, detalle, borrador]);

  useEffect(() => {
    finRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [detalle?.mensajes.length, enviando]);

  // Crea una conversación nueva reutilizando el contexto actual.
  async function nueva() {
    const actual = ++pedido.current;
    setError(null);
    try {
      const contexto = detalle?.contexto ?? borrador;
      const datos = await apiAsistente.abrirConversacion({
        nueva: true,
        ...(contexto?.tipo === 'solicitud' && contexto.id ? { solicitudId: contexto.id } : {}),
        ...(contexto?.tipo === 'candidato' && contexto.id ? { candidatoId: contexto.id } : {}),
      });
      if (actual === pedido.current) {
        setDetalle(datos);
        setBorrador(null);
      }
      setEntrada('');
      await recargar();
    } catch (e) {
      if (actual === pedido.current) setError(mensajeError(e));
    }
  }

  // Envía el mensaje a Salmi y pinta la respuesta en el hilo activo.
  async function enviar(texto: string) {
    const limpio = texto.trim();
    if (!limpio || enviando || (!detalle && !borrador)) return;

    let conversacionId = detalle?.conversacion.id ?? '';
    setError(null);
    setEnviando(true);

    try {
      // La conversación se crea recién ahora, no al abrir el asistente.
      if (!conversacionId && borrador) {
        const creada = await apiAsistente.abrirConversacion({
          ...(borrador.tipo === 'solicitud' && borrador.id ? { solicitudId: borrador.id } : {}),
          ...(borrador.tipo === 'candidato' && borrador.id ? { candidatoId: borrador.id } : {}),
        });
        conversacionId = creada.conversacion.id;
        setDetalle(creada);
        setBorrador(null);
        void recargar();
      }

      setEntrada('');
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
      if (e instanceof ErrorApi && (e.status === 429 || e.status === 503) && conversacionId) {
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

  // Archiva la conversación abierta y recarga el historial.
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
  const contexto = detalle?.contexto ?? borrador;
  const enChat = Boolean(detalle || borrador);
  const mensajes = detalle?.mensajes ?? [];
  const tituloChat = detalle?.conversacion.titulo ?? borrador?.etiqueta ?? '';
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
              {enfocado ? 'Ver Historial' : 'Pantalla Completa'}
            </Button>
            <Button sm onClick={() => void nueva()}>
              Nueva Conversación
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
          {!enChat ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <div className="max-w-md text-center">
                <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Elige Una Conversación</h2>
                <p className="mt-2 text-[13px] text-muted">
                  Abre una carpeta o una ficha y usa “Abrir en Salmi” para conversar con el CV y los archivos de esa persona.
                </p>
              </div>
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-3.5">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-ink">{tituloChat}</h2>
                  <p className="mt-0.5 truncate text-[12px] text-muted">
                    Contexto: {contexto?.etiqueta ?? 'sin candidato'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button variant="ghost" sm onClick={() => setEnfocado((v) => !v)}>
                    {enfocado ? 'Salir De Pantalla Completa' : 'Ampliar'}
                  </Button>
                  {detalle && (
                    <Button variant="ghost" sm onClick={() => void archivar()}>
                      Archivar
                    </Button>
                  )}
                </div>
              </header>

              <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5">
                {mensajes.length === 0 && (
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
                    </Button>
                  </div>
                )}

                {mensajes.map((m) => (
                  <div key={m.id} className={m.rol === 'usuario' ? 'flex justify-end' : 'flex justify-start'}>
                    <div
                      className={`max-w-[88%] rounded-2xl border px-3.5 py-2.5 text-[13px] leading-relaxed ${
                        m.rol === 'usuario'
                          ? 'whitespace-pre-wrap rounded-br-md border-ink bg-ink text-paper'
                          : 'rounded-bl-md border-line bg-paper text-ink'
                      }`}
                    >
                      {m.rol === 'asistente' ? <Markdown texto={m.texto} /> : m.texto}
                      {m.aviso && <p className="mt-2 border-t border-line pt-2 text-[10px] leading-snug text-muted">{m.aviso}</p>}
                    </div>
                  </div>
                ))}

                {enviando && (
                  <div className="flex justify-start">
                    <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-line bg-paper px-3.5 py-2.5 text-[12px] text-muted">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink" />
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink [animation-delay:120ms]" />
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink [animation-delay:240ms]" />
                      <span className="ml-1">Salmi está pensando…</span>
                    </div>
                  </div>
                )}
                <div ref={finRef} />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void enviar(entrada);
                }}
                className="border-t border-line p-3"
              >
                <div className="flex items-end gap-2">
                  <textarea
                    rows={2}
                    value={entrada}
                    maxLength={1000}
                    onChange={(e) => setEntrada(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void enviar(entrada);
                      }
                    }}
                    placeholder="Pregunta sobre el candidato o sus archivos…"
                    aria-label="Mensaje para Salmi"
                    className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-line bg-paper px-3 py-2 text-[13px] text-ink outline-none hover:border-ink focus:border-ink"
                  />
                  <Button type="submit" disabled={enviando || !entrada.trim()} aria-label="Enviar mensaje">
                    Enviar
                  </Button>
                </div>
              </form>
            </>
          )}
        </section>

        {!enfocado && (
          <Card>
            <h2 className="text-[13px] font-semibold">Contexto de Salmi</h2>
            {contexto && contexto.detalles.length > 0 ? (
              <>
                <p className="mt-1 text-[12px] text-muted">{contexto.etiqueta}</p>
                <dl className="mt-3 grid gap-2 text-[12px]">
                  {contexto.detalles.map((d) => (
                    <div key={d.etiqueta}>
                      <dt className="text-[11px] font-medium leading-snug text-muted">{d.etiqueta}</dt>
                      <dd className="mt-0.5 text-ink">{d.valor || '—'}</dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : (
              <p className="mt-2 text-[12px] text-muted">
                Sin candidato. Abre Salmi desde una carpeta para darle contexto.
              </p>
            )}

            {contexto && contexto.archivos.length > 0 && (
              <div className="mt-4 border-t border-line pt-3">
                <h3 className="text-[12px] font-semibold text-ink">Archivos</h3>
                <ul className="mt-1.5 space-y-1 text-[12px]">
                  {contexto.archivos.map((a) => (
                    <li key={a} className="flex items-center gap-1.5">
                      <span className="material-symbols-rounded text-[16px]" aria-hidden>
                        description
                      </span>
                      <span className="truncate">{a}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="mt-4 border-t border-line pt-3 text-[11px] leading-snug text-muted">
              Salmi lee el CV, las notas y los archivos de esta carpeta. Los datos personales se enmascaran antes de consultar al modelo.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}

// Botón del historial con título, fecha y último mensaje de la conversación.
function BotonConversacion({
  conversacion,
  activa,
  onClick,
}: {
  conversacion: Conversacion;
  activa: boolean;
  onClick: () => void;
}) {
  const fechaTexto = useMemo(() => fecha(conversacion.actualizadoEn), [conversacion.actualizadoEn]);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`mb-2 w-full rounded-lg border px-3 py-2.5 text-left transition ${
        activa ? 'border-ink bg-surface' : 'border-line bg-paper hover:bg-surface'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <b className="truncate text-[13px]">{conversacion.titulo}</b>
        <span className="flex-shrink-0 text-[10px] text-muted">{fechaTexto}</span>
      </div>
      {conversacion.ultimoMensaje && (
        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-muted">{textoPlano(conversacion.ultimoMensaje)}</p>
      )}
    </button>
  );
}
