// Workspace interno de Salmi: dos modos explícitos.
// - General: dudas sobre la consola y el proceso, sin datos de candidatos.
// - Con contexto: el CV y los archivos de la carpeta de SharePoint del candidato.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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

const SUGERENCIAS_GENERAL = [
  '¿Cómo creo una solicitud?',
  'Estados del proceso',
  '¿Qué documentos subo?',
  '¿Cómo funciona la evaluación?',
];

const SUGERENCIAS_CONTEXTO = [
  'Resume la experiencia',
  'Brechas frente al cargo',
  '5 preguntas de entrevista',
  '¿Qué archivos hay?',
];

type ModoSalmi = 'general' | 'contexto';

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
  const navigate = useNavigate();
  const { datos: lista, recargar } = useCarga(() => apiAsistente.conversaciones(), []);
  const [modo, setModo] = useState<ModoSalmi>(() =>
    params.get('solicitud') || params.get('candidato') || params.get('modo') === 'contexto' ? 'contexto' : 'general',
  );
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

    setModo('contexto');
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
        setParams({ modo: 'contexto' }, { replace: true });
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

  // Cada modo tiene su propio historial.
  const historialModo = useMemo(
    () =>
      (lista ?? []).filter((c) =>
        modo === 'general' ? c.contextoTipo === 'general' : c.contextoTipo !== 'general',
      ),
    [lista, modo],
  );

  // Sin selección explícita, retoma el hilo más reciente del modo activo.
  useEffect(() => {
    if (detalle || borrador || !historialModo.length || params.get('solicitud') || params.get('candidato')) return;
    void seleccionar(historialModo[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historialModo, detalle, borrador]);

  useEffect(() => {
    finRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [detalle?.mensajes.length, enviando]);

  function cambiarModo(nuevo: ModoSalmi) {
    if (nuevo === modo) return;
    ++pedido.current;
    setModo(nuevo);
    setDetalle(null);
    setBorrador(null);
    setEntrada('');
    setError(null);
    setParams(nuevo === 'contexto' ? { modo: 'contexto' } : {}, { replace: true });
  }

  const contexto = detalle?.contexto ?? borrador;

  // Crea una conversación nueva: general, o con el contexto ya abierto.
  async function nueva() {
    if (modo === 'contexto' && !contexto) {
      navigate('/archivos');
      return;
    }
    const actual = ++pedido.current;
    setError(null);
    try {
      const datos = await apiAsistente.abrirConversacion(
        modo === 'general'
          ? { nueva: true }
          : {
              nueva: true,
              ...(contexto?.tipo === 'solicitud' && contexto.id ? { solicitudId: contexto.id } : {}),
              ...(contexto?.tipo === 'candidato' && contexto.id ? { candidatoId: contexto.id } : {}),
            },
      );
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
    if (!limpio || enviando) return;
    if (modo === 'contexto' && !detalle && !borrador) return;

    let conversacionId = detalle?.conversacion.id ?? '';
    setError(null);
    setEnviando(true);

    try {
      // La conversación se crea recién ahora, no al abrir el asistente.
      if (!conversacionId) {
        const creada =
          modo === 'general'
            ? await apiAsistente.abrirConversacion({ nueva: true })
            : borrador
              ? await apiAsistente.abrirConversacion({
                  ...(borrador.tipo === 'solicitud' && borrador.id ? { solicitudId: borrador.id } : {}),
                  ...(borrador.tipo === 'candidato' && borrador.id ? { candidatoId: borrador.id } : {}),
                })
              : null;
        if (!creada) return;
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
  const enChat = modo === 'general' || Boolean(detalle || borrador);
  const mensajes = detalle?.mensajes ?? [];
  const tituloChat =
    detalle?.conversacion.titulo ??
    (modo === 'general' ? 'Nueva conversación general' : (borrador?.etiqueta ?? 'Nueva conversación'));
  const sugerencias = modo === 'general' ? SUGERENCIAS_GENERAL : SUGERENCIAS_CONTEXTO;
  const puedeCrear = modo === 'general' || Boolean(contexto);
  const columnas = enfocado
    ? 'grid gap-4 items-start'
    : modo === 'general'
      ? 'grid gap-4 items-start lg:grid-cols-[250px_minmax(0,1fr)]'
      : 'grid gap-4 items-start lg:grid-cols-[250px_minmax(0,1fr)_280px]';

  return (
    <div>
      <PageHeader
        title="Asistente"
        subtitle={
          modo === 'general'
            ? 'Dudas sobre la consola, los estados y el proceso. Salmi no ve fichas ni CV en este modo.'
            : 'Salmi lee el CV y los archivos de la carpeta de SharePoint del candidato.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div role="tablist" aria-label="Modo del asistente" className="flex items-center gap-1 rounded-[10px] border border-line bg-paper p-1">
              <button
                type="button"
                role="tab"
                aria-selected={modo === 'general'}
                onClick={() => cambiarModo('general')}
                className={`h-7 rounded-md px-2.5 text-[12px] font-medium transition ${
                  modo === 'general' ? 'bg-ink text-paper' : 'text-muted hover:text-ink'
                }`}
              >
                General
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modo === 'contexto'}
                onClick={() => cambiarModo('contexto')}
                className={`h-7 rounded-md px-2.5 text-[12px] font-medium transition ${
                  modo === 'contexto' ? 'bg-ink text-paper' : 'text-muted hover:text-ink'
                }`}
              >
                Con contexto
              </button>
            </div>
            <Button variant="ghost" sm onClick={() => setEnfocado((v) => !v)}>
              {enfocado ? 'Ver Historial' : 'Pantalla Completa'}
            </Button>
            <Button sm onClick={() => void nueva()}>
              {puedeCrear ? 'Nueva Conversación' : 'Elegir Carpeta'}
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
              <Chip>{historialModo.length}</Chip>
            </div>
            {!historialModo.length && (
              <Empty>
                {modo === 'general'
                  ? 'Aún no tienes conversaciones generales.'
                  : 'Aún no hay conversaciones con contexto. Abre una carpeta desde Archivos.'}
              </Empty>
            )}
            <div className="max-h-[520px] overflow-y-auto">
              {historialModo.map((c) => (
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
                <Link to="/archivos" className="mt-4 inline-flex h-9 items-center justify-center whitespace-nowrap rounded-[10px] border-[1.5px] border-ink bg-paper px-3 text-[12px] font-medium text-ink transition hover:bg-surface">
                  Ir a Archivos
                </Link>
              </div>
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-3.5">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-ink">{tituloChat}</h2>
                  <p className="mt-0.5 truncate text-[12px] text-muted">
                    {modo === 'general' ? 'Sin contexto de candidato' : `Contexto: ${contexto?.etiqueta ?? 'sin candidato'}`}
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
                      {modo === 'general'
                        ? 'Pregunta sobre la consola, los estados, los documentos o el proceso. En este modo Salmi no ve fichas ni CV.'
                        : 'Pregunta por la experiencia, las brechas o pide preguntas de entrevista.'}
                    </p>
                    {modo === 'contexto' && (
                      <Button sm onClick={() => void enviar('Prepara 8 preguntas de entrevista basadas en el CV y los archivos de esta carpeta.')}>
                        Preparar preguntas de entrevista
                      </Button>
                    )}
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
                <div className="mb-2 flex flex-wrap gap-1.5" aria-label="Preguntas frecuentes">
                  {sugerencias.map((s) => (
                    <button
                      key={s}
                      type="button"
                      disabled={enviando}
                      onClick={() => void enviar(s)}
                      className="rounded-full border border-line bg-paper px-2.5 py-1 text-left text-[11px] text-ink transition hover:border-ink hover:bg-surface disabled:opacity-40"
                    >
                      {s}
                    </button>
                  ))}
                </div>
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
                    placeholder={
                      modo === 'general'
                        ? 'Pregunta sobre la consola o el proceso…'
                        : 'Pregunta sobre el candidato o sus archivos…'
                    }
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

        {!enfocado && modo === 'contexto' && (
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
              Salmi lee el CV, las notas y los archivos de esta carpeta de SharePoint. Los datos personales se enmascaran antes de consultar al modelo.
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
