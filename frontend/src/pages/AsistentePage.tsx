// Workspace interno de Salmi: un solo historial y el hilo activo manda.
// - General: dudas sobre la consola y el proceso, sin datos de candidatos.
// - Con contexto: el CV y los archivos de la carpeta del candidato.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiAsistente } from '../api/asistente';
import { ErrorApi, mensajeError } from '../api/cliente';
import { Markdown, textoPlano } from '../components/Markdown';
import { Alert, Button, Card, Chip, Empty, Input, PageHeader, Select } from '../components/ui';
import { normalizarBusqueda } from '../lib/busqueda';
import { horaCorta } from '../lib/fechas';
import type {
  AccionAsistente,
  ContextoConversacion,
  Conversacion,
  ConversacionDetalle,
  MensajeConversacion,
  PropuestaAccion,
  TrazaHerramienta,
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

const SUGERENCIAS_POSTULACIONES = [
  '¿Cuántas postulaciones nuevas hay?',
  'Muéstrame las postulaciones pendientes',
  'Busca a una persona por nombre',
  '¿Qué documentos subo?',
];

const CONTEXTO_GENERAL: ContextoConversacion = {
  tipo: 'general',
  id: null,
  etiqueta: 'Sin candidato',
  detalles: [],
  archivos: [],
};

type FiltroHistorial = 'todas' | 'general' | 'contexto' | 'postulaciones';

// Agrupa el historial sin depender de la zona horaria del servidor.
function grupoFecha(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Anteriores';
  const hoy = new Date();
  const dia = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dias = Math.round((dia(hoy) - dia(d)) / 86_400_000);
  if (dias <= 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  if (d.getFullYear() === hoy.getFullYear() && d.getMonth() === hoy.getMonth()) return 'Este mes';
  return 'Anteriores';
}

// En Hoy/Ayer importa la hora; en el resto, la fecha.
function fechaLista(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const grupo = grupoFecha(iso);
  if (grupo === 'Hoy' || grupo === 'Ayer') return horaCorta(iso);
  const opciones: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short' };
  if (d.getFullYear() !== new Date().getFullYear()) opciones.year = 'numeric';
  return d.toLocaleDateString('es-CL', opciones);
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
  const { datos: identidad } = useCarga(() => apiAsistente.identidad(), []);
  const [detalle, setDetalle] = useState<ConversacionDetalle | null>(null);
  // Contexto sin conversación creada: el hilo nace al enviar el primer mensaje.
  const [borrador, setBorrador] = useState<ContextoConversacion | null>(null);
  // "Nueva conversación" sobre un candidato debe abrir un hilo nuevo, no reusar el último.
  const [forzarNueva, setForzarNueva] = useState(false);
  const [entrada, setEntrada] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [archivandoId, setArchivandoId] = useState<string | null>(null);
  const [resolviendo, setResolviendo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enfocado, setEnfocado] = useState(false);
  const [filtro, setFiltro] = useState<FiltroHistorial>('todas');
  const [busqueda, setBusqueda] = useState('');
  const pedido = useRef(0);
  const finRef = useRef<HTMLDivElement>(null);

  const consulta = params.toString();
  const activaId = params.get('c');

  // Abre el hilo pedido en la URL, o previsualiza la ficha/carpeta de origen.
  useEffect(() => {
    const id = params.get('c');
    const solicitudId = params.get('solicitud') ?? undefined;
    const candidatoId = params.get('candidato') ?? undefined;

    if (id) {
      if (detalle?.conversacion.id === id) return;
      const actual = ++pedido.current;
      setError(null);
      setBorrador(null);
      setForzarNueva(false);
      (async () => {
        try {
          const datos = await apiAsistente.obtenerConversacion(id);
          if (actual === pedido.current) setDetalle(datos);
        } catch (e) {
          if (actual !== pedido.current) return;
          setError(mensajeError(e));
          setDetalle(null);
          const p = new URLSearchParams(params);
          p.delete('c');
          setParams(p, { replace: true });
        }
      })();
      return;
    }

    if (!solicitudId && !candidatoId) return;

    const actual = ++pedido.current;
    setError(null);
    setDetalle(null);
    setBorrador(null);
    setForzarNueva(false);
    (async () => {
      try {
        const preview = await apiAsistente.previsualizarConversacion({ solicitudId, candidatoId });
        if (actual !== pedido.current) return;
        if (preview.conversacion) {
          setDetalle({ conversacion: preview.conversacion, mensajes: preview.mensajes, contexto: preview.contexto });
          // El hilo existente pasa a la URL estable; el contexto queda adentro.
          setParams({ c: preview.conversacion.id }, { replace: true });
        } else {
          setBorrador(preview.contexto);
        }
      } catch (e) {
        if (actual === pedido.current) setError(mensajeError(e));
      }
    })();
    // `consulta` resume los cambios de la URL; el resto se lee por valor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consulta]);

  // Sin selección explícita, retoma el hilo más reciente.
  useEffect(() => {
    if (activaId || params.get('solicitud') || params.get('candidato')) return;
    if (detalle || borrador || !lista?.length) return;
    setParams({ c: lista[0].id }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lista, detalle, borrador, consulta]);

  useEffect(() => {
    finRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [detalle?.mensajes.length, enviando]);

  const contexto = detalle?.contexto ?? borrador;
  const esContexto = Boolean(contexto && contexto.tipo !== 'general');
  const esPostulaciones = contexto?.tipo === 'postulaciones';
  const enChat = Boolean(detalle || borrador);
  const mensajes = detalle?.mensajes ?? [];

  function seleccionar(id: string) {
    if (id === activaId) return;
    setError(null);
    setBorrador(null);
    setForzarNueva(false);
    setParams({ c: id }, { replace: true });
  }

  // Borrador nuevo: general, o el mismo contexto del hilo que se está viendo.
  function nueva() {
    ++pedido.current;
    setError(null);
    setEntrada('');
    setDetalle(null);
    const mantenerContexto = esContexto && !esPostulaciones;
    setForzarNueva(mantenerContexto);
    setBorrador(mantenerContexto && contexto ? contexto : CONTEXTO_GENERAL);
    setParams({}, { replace: true });
  }

  async function nuevaPostulaciones() {
    ++pedido.current;
    setError(null);
    setEntrada('');
    setDetalle(null);
    setBorrador(null);
    setForzarNueva(false);
    try {
      const creada = await apiAsistente.abrirConversacion({ tipo: 'postulaciones', nueva: true });
      setDetalle(creada);
      setParams({ c: creada.conversacion.id }, { replace: true });
      void recargar();
    } catch (e) {
      setError(mensajeError(e));
    }
  }

  async function resolverPropuesta(mensajeId: string, accionId: string, permitir: boolean) {
    if (!detalle) return;
    setResolviendo(accionId);
    setError(null);
    try {
      const respuesta = permitir
        ? await apiAsistente.confirmarAccion(detalle.conversacion.id, accionId)
        : await apiAsistente.cancelarAccion(detalle.conversacion.id, accionId);
      setDetalle((d) => d ? {
        ...d,
        mensajes: [
          ...d.mensajes.map((m) => m.id === mensajeId
            ? { ...m, metadata: { ...m.metadata, propuestaEstado: permitir ? 'ejecutada' : 'cancelada' } }
            : m),
          ...(respuesta.mensajeAsistente ? [respuesta.mensajeAsistente] : []),
        ],
        acciones: (d.acciones ?? []).filter((a) => a.id !== accionId),
      } : d);
      void recargar();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setResolviendo(null);
    }
  }

  // Crea la conversación recién con el primer mensaje.
  async function enviar(texto: string) {
    const limpio = texto.trim();
    if (!limpio || enviando) return;

    let conversacionId = detalle?.conversacion.id ?? '';
    setError(null);
    setEnviando(true);

    try {
      if (!conversacionId) {
        const creada =
          borrador && borrador.tipo !== 'general'
            ? await apiAsistente.abrirConversacion({
                ...(borrador.tipo === 'solicitud' && borrador.id ? { solicitudId: borrador.id } : {}),
                ...(borrador.tipo === 'candidato' && borrador.id ? { candidatoId: borrador.id } : {}),
                ...(forzarNueva ? { nueva: true } : {}),
              })
            : await apiAsistente.abrirConversacion({ nueva: true });
        conversacionId = creada.conversacion.id;
        setDetalle(creada);
        setBorrador(null);
        setForzarNueva(false);
        setParams({ c: conversacionId }, { replace: true });
        void recargar();
      }

      setEntrada('');
      const temporal: MensajeConversacion = {
        id: `local-${nuevoIdLocal()}`,
        conversacionId,
        rol: 'usuario',
        texto: limpio,
        tipo: 'texto',
        metadata: {},
        aviso: null,
        modelo: null,
        creadoEn: new Date().toISOString(),
      };
      setDetalle((d) => (d ? { ...d, mensajes: [...d.mensajes, temporal] } : d));

      const respuesta = await apiAsistente.enviarMensaje(conversacionId, limpio);
      const accionNueva: AccionAsistente | null = respuesta.propuesta
        ? {
            id: respuesta.propuesta.accionId,
            herramienta: respuesta.propuesta.herramienta,
            resumen: respuesta.propuesta.resumen,
            estado: 'propuesta',
            argumentos: respuesta.propuesta.detalle,
            resultado: null,
            expiraEn: respuesta.propuesta.expiraEn,
          }
        : null;
      setDetalle((d) => {
        if (!d || d.conversacion.id !== conversacionId) return d;
        return {
          ...d,
          mensajes: [
            ...d.mensajes.filter((m) => m.id !== temporal.id),
            respuesta.mensajeUsuario,
            respuesta.mensajeAsistente,
          ],
          acciones: accionNueva ? [...(d.acciones ?? []), accionNueva] : d.acciones,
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
                    tipo: 'texto',
                    metadata: {},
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

  // Archiva desde el hilo o desde la fila del historial.
  async function archivar(id: string) {
    setArchivandoId(id);
    setError(null);
    try {
      await apiAsistente.archivarConversacion(id);
      const esActiva = detalle?.conversacion.id === id;
      if (esActiva) {
        setDetalle(null);
        setBorrador(null);
        setForzarNueva(false);
      }
      await recargar();
      if (esActiva) setParams({}, { replace: true });
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setArchivandoId(null);
    }
  }

  const historial = useMemo(() => {
    const q = normalizarBusqueda(busqueda.trim());
    return (lista ?? []).filter((c) => {
      if (filtro === 'general' && c.contextoTipo !== 'general') return false;
      if (filtro === 'contexto' && (c.contextoTipo === 'general' || c.contextoTipo === 'postulaciones')) return false;
      if (filtro === 'postulaciones' && c.contextoTipo !== 'postulaciones') return false;
      if (!q) return true;
      return normalizarBusqueda([c.titulo, c.ultimoMensaje ?? ''].join(' ')).includes(q);
    });
  }, [lista, filtro, busqueda]);

  const grupos = useMemo(() => {
    const salida: { titulo: string; items: Conversacion[] }[] = [];
    for (const c of historial) {
      const titulo = grupoFecha(c.actualizadoEn);
      const ultimo = salida[salida.length - 1];
      if (ultimo?.titulo === titulo) ultimo.items.push(c);
      else salida.push({ titulo, items: [c] });
    }
    return salida;
  }, [historial]);

  const activaEnLista = lista?.find((c) => c.id === activaId);
  const tituloChat =
    activaEnLista?.titulo ??
    detalle?.conversacion.titulo ??
    (esContexto ? (contexto?.etiqueta ?? 'Nueva conversación') : 'Nueva conversación');
  const sugerencias = esPostulaciones
    ? SUGERENCIAS_POSTULACIONES
    : esContexto
      ? SUGERENCIAS_CONTEXTO
      : SUGERENCIAS_GENERAL;
  const columnas = enfocado
    ? 'grid gap-4 items-start'
    : esContexto && !esPostulaciones
      ? 'grid gap-4 items-start lg:grid-cols-[260px_minmax(0,1fr)_280px]'
      : 'grid gap-4 items-start lg:grid-cols-[260px_minmax(0,1fr)]';

  return (
    <div>
      <PageHeader
        title="Asistente"
        subtitle="Pregunta, busca personas y ejecuta acciones del proceso con confirmación. Cada conversación recuerda su contexto."
        actions={
          <div className="flex flex-wrap gap-1.5">
            <Button variant="ghost" sm onClick={() => void nuevaPostulaciones()}>
              Nuevas postulaciones
            </Button>
            {enChat && <Button sm onClick={nueva}>Nueva Conversación</Button>}
          </div>
        }
      />

      {error && <Alert tone="err">{error}</Alert>}

      <div className={columnas}>
        {!enfocado && (
          <Card className="p-3">
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <h2 className="text-[13px] font-semibold">Conversaciones</h2>
              <Chip>{historial.length}</Chip>
            </div>
            <div className="mb-2 flex flex-col gap-1.5">
              <Input
                aria-label="Buscar conversaciones"
                placeholder="Buscar en el historial"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="h-9 text-[12px]"
              />
              <Select
                aria-label="Filtrar conversaciones"
                value={filtro}
                onChange={(e) => setFiltro(e.target.value as FiltroHistorial)}
                className="h-9 text-[12px]"
              >
                <option value="todas">Todas</option>
                <option value="general">Generales</option>
                <option value="contexto">Con contexto</option>
                <option value="postulaciones">Postulaciones</option>
              </Select>
            </div>
            {!historial.length ? (
              <Empty>
                {busqueda || filtro !== 'todas'
                  ? 'No hay conversaciones que coincidan.'
                  : 'Aún no hay conversaciones.'}
              </Empty>
            ) : (
              <div className="max-h-[calc(100vh-330px)] overflow-y-auto">
                {grupos.map((g) => (
                  <div key={g.titulo}>
                    <p className="px-1 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted2">
                      {g.titulo}
                    </p>
                    {g.items.map((c) => (
                      <FilaConversacion
                        key={c.id}
                        conversacion={c}
                        activa={c.id === activaId}
                        archivando={archivandoId === c.id}
                        onClick={() => seleccionar(c.id)}
                        onArchivar={() => void archivar(c.id)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        <section className="flex min-h-[520px] flex-col overflow-hidden rounded-xl border border-line bg-paper lg:h-[calc(100vh-220px)]">
          {!enChat ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <div className="max-w-md text-center">
                <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">
                  Ninguna Conversación Abierta
                </h2>
                <p className="mt-2 text-[13px] text-muted">
                  Empieza una conversación general o abre una ficha y usa “Abrir en Salmi” para conversar
                  con el CV y los archivos de esa persona.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button sm onClick={nueva}>Nueva Conversación</Button>
                  <Button variant="ghost" sm onClick={() => navigate('/archivos')}>
                    Abrir desde Archivos
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-3.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-semibold text-ink">{tituloChat}</h2>
                    {identidad && <Chip>{identidad.nombre} · {identidad.rol}</Chip>}
                  </div>
                  <p className="mt-0.5 truncate text-[12px] text-muted">
                    {esPostulaciones
                      ? 'Bandeja de nuevas postulaciones'
                      : esContexto
                        ? `Contexto: ${contexto?.etiqueta ?? 'sin candidato'}`
                        : 'Sin contexto de persona'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button variant="ghost" sm onClick={() => setEnfocado(false)}>
                    Cambiar
                  </Button>
                  <Button variant="ghost" sm onClick={() => setEnfocado((v) => !v)}>
                    {enfocado ? 'Ver Historial' : 'Ampliar'}
                  </Button>
                  {detalle && (
                    <Button
                      variant="ghost"
                      sm
                      disabled={archivandoId === detalle.conversacion.id}
                      onClick={() => void archivar(detalle.conversacion.id)}
                    >
                      Archivar
                    </Button>
                  )}
                </div>
              </header>

              <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5">
                {mensajes.length === 0 && (
                  <div className="space-y-3">
                    <p className="text-[13px] text-muted">
                      {esPostulaciones
                        ? 'Pregunta cuántas postulaciones hay, muéstrame las pendientes o busca a una persona por nombre.'
                        : esContexto
                          ? 'Pregunta por la experiencia, las brechas o pide preguntas de entrevista.'
                          : 'Pregunta sobre la consola, los estados, los documentos o el proceso.'}
                    </p>
                    {esContexto && !esPostulaciones && (
                      <Button
                        sm
                        onClick={() =>
                          void enviar('Prepara 8 preguntas de entrevista basadas en el CV y los archivos de esta carpeta.')
                        }
                      >
                        Preparar preguntas de entrevista
                      </Button>
                    )}
                  </div>
                )}

                {mensajes.map((m) => {
                  const propuesta = (m.metadata?.propuesta ?? null) as PropuestaAccion | null;
                  const trazas = (m.metadata?.herramientas ?? []) as TrazaHerramienta[];
                  const propuestaEstado = m.metadata?.propuestaEstado as string | undefined;
                  const pendiente = Boolean(propuesta) &&
                    !propuestaEstado &&
                    (detalle?.acciones ?? []).some((a) => a.id === propuesta?.accionId);
                  return (
                    <div key={m.id} className={m.rol === 'usuario' ? 'flex justify-end' : 'flex justify-start'}>
                      <div
                        className={`max-w-[88%] rounded-2xl border px-3.5 py-2.5 text-[13px] leading-relaxed ${
                          m.rol === 'usuario'
                            ? 'whitespace-pre-wrap rounded-br-md border-ink bg-ink text-paper'
                            : 'rounded-bl-md border-line bg-paper text-ink'
                        }`}
                      >
                        {m.rol === 'asistente' ? <Markdown texto={m.texto} /> : m.texto}
                        {trazas.length > 0 && (
                          <details className="mt-2 border-t border-line pt-2">
                            <summary className="cursor-pointer text-[11px] text-muted">
                              Herramientas usadas ({trazas.length})
                            </summary>
                            <ul className="mt-1 space-y-1">
                              {trazas.map((t, i) => (
                                <li key={`${t.nombre}-${i}`} className="text-[11px] leading-snug text-muted">
                                  <span className="font-medium text-ink">{t.nombre}</span>
                                  {' · '}{t.estado === 'ok' ? 'ok' : 'error'}{' · '}{t.resumen}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                        {propuesta && (
                          <PropuestaCard
                            propuesta={propuesta}
                            pendiente={pendiente}
                            resolviendo={resolviendo === propuesta.accionId}
                            onResolver={(permitir) => void resolverPropuesta(m.id, propuesta.accionId, permitir)}
                          />
                        )}
                        {m.aviso && <p className="mt-2 border-t border-line pt-2 text-[10px] leading-snug text-muted">{m.aviso}</p>}
                        {m.rol === 'asistente' && m.modelo && (
                          <p className="mt-1 text-[10px] text-muted2">{m.modelo}</p>
                        )}
                      </div>
                    </div>
                  );
                })}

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
                {mensajes.length === 0 && (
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
                )}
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
                      esContexto
                        ? 'Pregunta sobre el candidato o sus archivos…'
                        : 'Pregunta sobre la consola o el proceso…'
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

        {!enfocado && esContexto && !esPostulaciones && (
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

// Fila del historial: tipo, fecha, último mensaje con su autor y archivar.
function FilaConversacion({
  conversacion,
  activa,
  archivando,
  onClick,
  onArchivar,
}: {
  conversacion: Conversacion;
  activa: boolean;
  archivando: boolean;
  onClick: () => void;
  onArchivar: () => void;
}) {
  const tipo =
    conversacion.contextoTipo === 'general'
      ? 'General'
      : conversacion.contextoTipo === 'postulaciones'
        ? 'Postulaciones'
        : 'Contexto';
  const autor = conversacion.ultimoRol === 'usuario' ? 'Tú' : 'Salmi';
  return (
    <div
      className={`mb-1 flex items-start gap-1 rounded-lg border transition ${
        activa ? 'border-ink bg-surface' : 'border-line bg-paper hover:bg-surface'
      }`}
    >
      <button type="button" onClick={onClick} className="min-w-0 flex-1 px-3 py-2.5 text-left">
        <div className="flex items-center gap-2">
          <b className="min-w-0 flex-1 truncate text-[13px]">{conversacion.titulo}</b>
          <span className="shrink-0 text-[10px] text-muted">{fechaLista(conversacion.actualizadoEn)}</span>
        </div>
        <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] leading-snug text-muted">
          <span className="shrink-0 rounded-full border border-line bg-surface px-1.5 py-0.5 text-[10px]">{tipo}</span>
          {conversacion.ultimoMensaje && (
            <span className="min-w-0 truncate">
              {autor}: {textoPlano(conversacion.ultimoMensaje)}
            </span>
          )}
        </div>
      </button>
      <button
        type="button"
        onClick={onArchivar}
        disabled={archivando}
        aria-label={`Archivar ${conversacion.titulo}`}
        title="Archivar"
        className="mr-1 mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition hover:bg-paper hover:text-ink disabled:opacity-40"
      >
        <span className="material-symbols-rounded text-[18px]" aria-hidden>
          archive
        </span>
      </button>
    </div>
  );
}

// Tarjeta de una acción propuesta: el usuario decide si se ejecuta.
function PropuestaCard({
  propuesta,
  pendiente,
  resolviendo,
  onResolver,
}: {
  propuesta: PropuestaAccion;
  pendiente: boolean;
  resolviendo: boolean;
  onResolver: (permitir: boolean) => void;
}) {
  return (
    <div className="mt-2 rounded-xl border border-line bg-surface p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
          Acción propuesta
        </p>
        <Chip>{pendiente ? 'Pendiente' : 'Resuelta'}</Chip>
      </div>
      <p className="mt-1 text-[13px] font-medium text-ink">{propuesta.resumen}</p>
      <pre className="mt-1 max-h-28 overflow-auto whitespace-pre-wrap text-[10px] leading-snug text-muted">
        {JSON.stringify(propuesta.detalle, null, 2)}
      </pre>
      {pendiente && (
        <div className="mt-2 flex gap-2">
          <Button sm disabled={resolviendo} onClick={() => onResolver(true)}>
            Permitir
          </Button>
          <Button sm variant="ghost" disabled={resolviendo} onClick={() => onResolver(false)}>
            Denegar
          </Button>
        </div>
      )}
    </div>
  );
}
