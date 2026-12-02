// Workspace interno de Salmi: un solo historial y el hilo activo manda.
// - General: dudas sobre la consola y el proceso, sin datos de candidatos.
// - Con contexto: el CV y los archivos de la carpeta del candidato.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { apiAsistente } from '../api/asistente';
import { ErrorApi, mensajeError } from '../api/cliente';
import { Markdown, textoPlano } from '../components/Markdown';
import { Modal } from '../components/Modal';
import { Alert, Button, Card, Chip, Empty, Input, Select } from '../components/ui';
import { DatosHerramienta } from '../components/asistente/DatosHerramienta';
import { IdentidadChip } from '../components/asistente/IdentidadChip';
import { MenuAcciones } from '../components/asistente/MenuAcciones';
import { PersonaPicker } from '../components/asistente/PersonaPicker';
import { PropuestaCard } from '../components/asistente/PropuestaCard';
import { SalmiAvatar } from '../components/asistente/SalmiAvatar';
import { SugerenciasChat } from '../components/asistente/SugerenciasChat';
import { TrazaHerramientas } from '../components/asistente/TrazaHerramientas';
import {
  borrarBorrador,
  borrarContextoBorrador,
  guardarContextoBorrador,
  leerBorrador,
  leerContextoBorrador,
  useBorrador,
} from '../components/asistente/useBorrador';
import { puede, useSesion } from '../context/SesionContext';
import { normalizarBusqueda } from '../lib/busqueda';
import { horaCorta } from '../lib/fechas';
import type { Rol } from '../lib/types';
import type {
  AccionAsistente,
  ContextoConversacion,
  Conversacion,
  ConversacionDetalle,
  MensajeConversacion,
  PropuestaAccion,
  ResultadoHerramienta,
  TrazaHerramienta,
} from '../lib/tiposAsistente';
import { useCarga } from '../lib/useCarga';
import { useMediaQuery } from '../lib/useMediaQuery';

const FALLBACK_INTERNO =
  'El asistente no está disponible en este momento. Puedes revisar la ficha y las observaciones directamente, o intentar nuevamente en unos minutos.';

const SUGERENCIAS_GENERAL: Record<Rol, string[]> = {
  admin: [
    '¿Cuántas postulaciones hay?',
    'Últimas 5 postulaciones',
    'Busca a una persona',
    '¿Qué documentos subo?',
  ],
  analista: [
    '¿Cuántas postulaciones hay?',
    'Últimas 5 postulaciones',
    'Busca a una persona',
    '¿Qué documentos subo?',
  ],
  evaluador: [
    'Mis solicitudes asignadas',
    '¿Qué entrevistas tengo esta semana?',
    '¿Cómo registro una evaluación?',
    '¿Qué documentos subo?',
  ],
  jefatura: [
    'Resumen del proceso',
    '¿Qué solicitudes hay?',
    '¿Cómo funciona la evaluación?',
    '¿Qué documentos subo?',
  ],
};

const SUGERENCIAS_CONTEXTO = [
  'Resume la experiencia',
  'Brechas frente al cargo',
  'Revisa la carpeta',
  'Agenda una entrevista',
];

const SUGERENCIAS_CONTEXTO_EVALUADOR = [
  'Resume la experiencia',
  'Brechas frente al cargo',
  'Agenda una entrevista',
  '¿Qué documentos faltan?',
];

const SUGERENCIAS_CONTEXTO_JEFATURA = [
  'Resume la experiencia',
  'Brechas frente al cargo',
  '¿Qué evaluación tiene?',
  '¿Cuál es el siguiente paso?',
];

const CONTEXTO_GENERAL: ContextoConversacion = {
  tipo: 'general',
  id: null,
  etiqueta: 'Sin candidato',
  detalles: [],
  archivos: [],
};

function claveContexto(contexto: ContextoConversacion): string {
  return `n:${contexto.tipo}:${contexto.id ?? ''}`;
}

type FiltroHistorial = 'todas' | 'general' | 'contexto';

// El hilo activo no se escribe en la URL: se restaura en la misma pestaña.
const CLAVE_ACTIVA = 'aquachile.asistente.activa';

function claveActiva(usuarioId: string): string {
  return `${CLAVE_ACTIVA}.${usuarioId}`;
}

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
  const ubicacion = useLocation();
  const { usuario } = useSesion();
  const [activaId, setActivaId] = useState<string | null>(() => {
    if (!usuario) return null;
    try {
      return sessionStorage.getItem(claveActiva(usuario.id));
    } catch {
      return null;
    }
  });
  const rol = usuario?.rol ?? 'jefatura';
  const esGestion = puede(rol, 'revisarPostulaciones');
  const esEvaluador = rol === 'evaluador';
  const esJefatura = rol === 'jefatura';
  const { datos: lista, cargando: cargandoLista, error: errorLista, recargar } = useCarga(
    () => apiAsistente.conversaciones(),
    [],
  );
  const { datos: identidad } = useCarga(() => apiAsistente.identidad(), []);
  const [detalle, setDetalle] = useState<ConversacionDetalle | null>(null);
  const [cargandoHilo, setCargandoHilo] = useState(false);
  // Contexto sin conversación creada: el hilo nace al enviar el primer mensaje.
  const [borrador, setBorrador] = useState<ContextoConversacion | null>(null);
  // "Nueva conversación" sobre un candidato debe abrir un hilo nuevo, no reusar el último.
  const [forzarNueva, setForzarNueva] = useState(false);
  const claveBorrador = detalle?.conversacion.id
    ? `c:${detalle.conversacion.id}`
    : borrador
      ? `n:${borrador.tipo}:${borrador.id ?? ''}`
      : 'n:general';
  const { texto: entrada, setTexto: setEntrada, limpiar: limpiarBorrador } = useBorrador(usuario?.id, claveBorrador);
  const [enviando, setEnviando] = useState(false);
  const [eliminando, setEliminando] = useState<Conversacion | null>(null);
  const [renombrando, setRenombrando] = useState<Conversacion | null>(null);
  const [tituloRenombrar, setTituloRenombrar] = useState('');
  const [personaAbierta, setPersonaAbierta] = useState(false);
  const [resolviendo, setResolviendo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reintento, setReintento] = useState<string | null>(null);
  const esMovil = useMediaQuery('(max-width: 1023px)');
  const [enfocado, setEnfocado] = useState(false);
  useEffect(() => {
    if (esMovil) setEnfocado(true);
  }, [esMovil]);
  const [filtro, setFiltro] = useState<FiltroHistorial>('todas');
  const [busqueda, setBusqueda] = useState('');
  const pedido = useRef(0);
  const falloActiva = useRef(false);
  const restaurarBorrador = useRef(false);
  const finRef = useRef<HTMLDivElement>(null);

  const consulta = params.toString();

  const fijarActiva = useCallback((id: string | null) => {
    setActivaId(id);
    if (!usuario) return;
    try {
      const clave = claveActiva(usuario.id);
      if (id) sessionStorage.setItem(clave, id);
      else sessionStorage.removeItem(clave);
    } catch {
      // Navegador sin sessionStorage: el hilo sigue solo en memoria.
    }
  }, [usuario?.id]);

  const limpiarUrl = useCallback(() => {
    setParams({}, { replace: true });
  }, [setParams]);

  async function cargarConversacion(id: string) {
    const actual = ++pedido.current;
    setError(null);
    setDetalle(null);
    setCargandoHilo(true);
    setBorrador(null);
    setForzarNueva(false);
    try {
      const datos = await apiAsistente.obtenerConversacion(id);
      if (actual !== pedido.current) return;
      falloActiva.current = false;
      setDetalle(datos);
    } catch (e) {
      if (actual !== pedido.current) return;
      const noEncontrada = e instanceof ErrorApi && e.status === 404;
      setDetalle(null);
      fijarActiva(null);
      limpiarUrl();
      if (noEncontrada) {
        // El hilo guardado ya no existe o pertenece a otro usuario:
        // se deja que el efecto abra el más reciente.
        falloActiva.current = false;
        setError(null);
        return;
      }
      falloActiva.current = true;
      setError(mensajeError(e));
    } finally {
      if (actual === pedido.current) setCargandoHilo(false);
    }
  }

  async function previsualizar(solicitudId?: string, candidatoId?: string) {
    const actual = ++pedido.current;
    setError(null);
    setDetalle(null);
    setCargandoHilo(true);
    setBorrador(null);
    setForzarNueva(false);
    try {
      const preview = await apiAsistente.previsualizarConversacion({ solicitudId, candidatoId });
      if (actual !== pedido.current) return;
      if (preview.conversacion) {
        setDetalle({ conversacion: preview.conversacion, mensajes: preview.mensajes, contexto: preview.contexto });
        fijarActiva(preview.conversacion.id);
      } else {
        setBorrador(preview.contexto);
      }
    } catch (e) {
      if (actual === pedido.current) setError(mensajeError(e));
    } finally {
      if (actual === pedido.current) setCargandoHilo(false);
    }
  }

  // Los enlaces antiguos con IDs en la URL se aceptan una vez y se limpian.
  const inicio = useRef(false);
  useEffect(() => {
    if (inicio.current) return;
    inicio.current = true;
    const estado = (ubicacion.state ?? {}) as { solicitudId?: string; candidatoId?: string };
    const id = params.get('c');
    const solicitudId = params.get('solicitud') ?? estado.solicitudId;
    const candidatoId = params.get('candidato') ?? estado.candidatoId;
    if (consulta) limpiarUrl();
    if (id) {
      fijarActiva(id);
      void cargarConversacion(id);
      return;
    }
    if (activaId) {
      void cargarConversacion(activaId);
      return;
    }
    // Si había un chat nuevo sin enviar, se retoma ese borrador en vez de
    // abrir automáticamente la conversación más reciente.
    const contextoGuardado = leerContextoBorrador(usuario?.id);
    if (contextoGuardado && leerBorrador(usuario?.id, claveContexto(contextoGuardado)).trim()) {
      restaurarBorrador.current = true;
      setBorrador(contextoGuardado);
      setForzarNueva(true);
      return;
    }
    if (contextoGuardado) borrarContextoBorrador(usuario?.id);
    if (solicitudId || candidatoId) void previsualizar(solicitudId, candidatoId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sin selección explícita, retoma el hilo más reciente. Si falla, no reintenta.
  useEffect(() => {
    if (restaurarBorrador.current || falloActiva.current || activaId || detalle || borrador || !lista?.length) return;
    const primera = lista[0].id;
    fijarActiva(primera);
    void cargarConversacion(primera);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lista, activaId, detalle, borrador, fijarActiva]);

  useEffect(() => {
    finRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [detalle?.mensajes.length, enviando]);

  const contexto = detalle?.contexto ?? borrador;
  // Los hilos antiguos de "Nuevas postulaciones" se muestran como generales.
  const esPostulacionesLegacy = contexto?.tipo === 'postulaciones';
  const esContexto = Boolean(contexto && contexto.tipo !== 'general' && !esPostulacionesLegacy);
  const enChat = Boolean(detalle || borrador);
  const mensajes = detalle?.mensajes ?? [];
  const itemsNuevoChat = [
    { etiqueta: 'Chat general', icono: 'chat', onClick: nueva },
    {
      etiqueta: puede(rol, 'verCandidatos') ? 'Buscar persona' : 'Buscar solicitud',
      icono: 'person_search',
      onClick: () => setPersonaAbierta(true),
    },
  ];

  function seleccionar(id: string) {
    if (id === activaId) return;
    falloActiva.current = false;
    setReintento(null);
    borrarContextoBorrador(usuario?.id);
    fijarActiva(id);
    limpiarUrl();
    void cargarConversacion(id);
  }

  // Borrador nuevo: general, o el mismo contexto del hilo que se está viendo.
  function nueva() {
    ++pedido.current;
    setError(null);
    setReintento(null);
    setDetalle(null);
    setCargandoHilo(false);
    const mantenerContexto = esContexto;
    const siguiente = mantenerContexto && contexto ? contexto : CONTEXTO_GENERAL;
    limpiarBorrador();
    borrarBorrador(usuario?.id, claveContexto(siguiente));
    borrarContextoBorrador(usuario?.id);
    setForzarNueva(mantenerContexto);
    setBorrador(siguiente);
    falloActiva.current = false;
    fijarActiva(null);
    limpiarUrl();
  }

  // Si el usuario empieza a escribir en un chat que todavía no existe, se
  // recuerda el contexto para poder retomarlo al volver a /asistente.
  useEffect(() => {
    if (!usuario?.id || !borrador || !entrada.trim()) return;
    guardarContextoBorrador(usuario.id, borrador);
  }, [usuario?.id, borrador, entrada]);

  async function resolverPropuesta(mensajeId: string, accionId: string, permitir: boolean) {
    if (!detalle) return;
    const conversacionId = detalle.conversacion.id;
    setResolviendo(accionId);
    setError(null);
    try {
      const respuesta = permitir
        ? await apiAsistente.confirmarAccion(conversacionId, accionId)
        : await apiAsistente.cancelarAccion(conversacionId, accionId);
      setDetalle((d) => d && d.conversacion.id === conversacionId ? {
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
    if (!limpio || enviando || cargandoHilo) return;

    let conversacionId = detalle?.conversacion.id ?? '';
    setError(null);
    setReintento(null);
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
        fijarActiva(conversacionId);
        limpiarUrl();
        falloActiva.current = false;
        void recargar();
      }

      limpiarBorrador();
      borrarContextoBorrador(usuario?.id);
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
      setDetalle((d) => d && d.conversacion.id === conversacionId
        ? { ...d, mensajes: [...d.mensajes, temporal] }
        : d);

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
        if (e.status === 503) setReintento(limpio);
        setDetalle((d) =>
          d && d.conversacion.id === conversacionId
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

  async function renombrar(conversacion: Conversacion) {
    const titulo = tituloRenombrar.trim();
    if (!titulo) return;
    setError(null);
    try {
      const actualizada = await apiAsistente.renombrarConversacion(conversacion.id, titulo);
      setDetalle((d) => d && d.conversacion.id === conversacion.id ? { ...d, conversacion: actualizada } : d);
      setRenombrando(null);
      setTituloRenombrar('');
      await recargar();
    } catch (e) {
      setError(mensajeError(e));
    }
  }

  async function eliminar(conversacion: Conversacion) {
    setError(null);
    const eraActiva = detalle?.conversacion.id === conversacion.id;
    try {
      await apiAsistente.eliminarConversacion(conversacion.id);
      if (eraActiva) {
        setDetalle((d) => d?.conversacion.id === conversacion.id ? null : d);
        setBorrador(null);
        setForzarNueva(false);
        falloActiva.current = false;
        fijarActiva(null);
        limpiarUrl();
      }
      setEliminando(null);
      await recargar();
    } catch (e) {
      setError(mensajeError(e));
    }
  }

  async function abrirPersona(persona: { candidatoId?: string; solicitudId?: string }) {
    const actual = ++pedido.current;
    setError(null);
    setCargandoHilo(true);
    try {
      const creada = await apiAsistente.abrirConversacion({ ...persona, nueva: true });
      if (actual !== pedido.current) return;
      setDetalle(creada);
      setBorrador(null);
      setForzarNueva(false);
      setPersonaAbierta(false);
      fijarActiva(creada.conversacion.id);
      limpiarUrl();
      falloActiva.current = false;
      void recargar();
    } catch (e) {
      if (actual === pedido.current) setError(mensajeError(e));
    } finally {
      if (actual === pedido.current) setCargandoHilo(false);
    }
  }

  const historial = useMemo(() => {
    const q = normalizarBusqueda(busqueda.trim());
    return (lista ?? []).filter((c) => {
      if (filtro === 'general' && c.contextoTipo !== 'general' && c.contextoTipo !== 'postulaciones') return false;
      if (filtro === 'contexto' && (c.contextoTipo === 'general' || c.contextoTipo === 'postulaciones')) return false;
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
  const sugerencias = esContexto
    ? esEvaluador
      ? SUGERENCIAS_CONTEXTO_EVALUADOR
      : esJefatura
        ? SUGERENCIAS_CONTEXTO_JEFATURA
        : SUGERENCIAS_CONTEXTO
    : (SUGERENCIAS_GENERAL[rol] ?? SUGERENCIAS_GENERAL.analista);
  const contextoEtiqueta = esContexto
    ? (contexto?.etiqueta ?? 'Persona')
    : 'General';
  const descripcionInicial = esGestion
    ? 'Puedo revisar postulaciones, abrir la ficha de una persona, mirar su carpeta, agendar una entrevista o preparar un informe.'
    : esEvaluador
      ? 'Puedo revisar tus solicitudes asignadas, la ficha del candidato, su carpeta y el estado de la evaluación.'
      : 'Puedo resumir el proceso, revisar solicitudes e indicadores y orientarte sobre la documentación.';
  const columnas = enfocado
    ? 'grid min-h-0 flex-1 gap-4 items-start'
    : 'grid min-h-0 flex-1 gap-4 items-start lg:grid-cols-[280px_minmax(0,1fr)] lg:items-stretch';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {errorLista && (
        <Alert tone="err">
          {errorLista}{' '}
          <Button sm variant="ghost" onClick={() => void recargar()}>
            Reintentar
          </Button>
        </Alert>
      )}
      {error && <Alert tone="err">{error}</Alert>}
      {reintento && (
        <Alert tone="err">
          No se pudo enviar el último mensaje.{' '}
          <Button
            sm
            variant="ghost"
            onClick={() => {
              const texto = reintento;
              setReintento(null);
              void enviar(texto);
            }}
          >
            Reintentar
          </Button>
        </Alert>
      )}

      <div className={`${columnas} min-w-0`}>
        {!enfocado && (
          <Card className="min-w-0 p-3 lg:flex lg:h-full lg:min-h-0 lg:flex-col">
            <div className="mb-3 flex items-center gap-2">
              <MenuAcciones
                ariaLabel="Nuevo chat"
                align="left"
                className="flex-1"
                trigger={
                  <>
                    <span className="material-symbols-rounded text-[18px]" aria-hidden>
                      add
                    </span>
                    Nuevo chat
                  </>
                }
                triggerClassName="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-ink px-3 text-[12px] font-semibold text-paper transition hover:bg-[#23211f]"
                items={itemsNuevoChat}
              />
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
              </Select>
            </div>
            {!historial.length ? (
              <Empty>
                {cargandoLista
                  ? 'Cargando conversaciones…'
                  : errorLista
                    ? 'No se pudo cargar el historial.'
                    : busqueda || filtro !== 'todas'
                      ? 'No hay conversaciones que coincidan.'
                      : 'Aún no hay conversaciones.'}
              </Empty>
            ) : (
              <div className="min-w-0 max-h-[40vh] overflow-y-auto pr-1 lg:max-h-none lg:flex-1">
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
                        onClick={() => seleccionar(c.id)}
                        onRenombrar={() => {
                          setRenombrando(c);
                          setTituloRenombrar(c.titulo);
                        }}
                        onEliminar={() => setEliminando(c)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        <section className="flex min-h-[520px] min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-paper lg:h-full lg:min-h-0">
          {cargandoHilo && !enChat ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <Empty>Cargando conversación…</Empty>
            </div>
          ) : !enChat ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <div className="max-w-lg text-center">
                <SalmiAvatar size={56} className="mx-auto" />
                <h2 className="mt-3 text-[20px] font-semibold tracking-[-0.01em] text-ink">¿En qué te ayudo?</h2>
                <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-muted">
                  {descripcionInicial}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Button onClick={nueva}>Chat general</Button>
                  <Button variant="ghost" onClick={() => setPersonaAbierta(true)}>
                    {puede(rol, 'verCandidatos') ? 'Buscar persona' : 'Buscar solicitud'}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-2">
                  <button
                    type="button"
                    aria-label={enfocado ? 'Mostrar historial' : 'Ocultar historial'}
                    title={enfocado ? 'Mostrar historial' : 'Ocultar historial'}
                    onClick={() => setEnfocado((v) => !v)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition hover:bg-surface hover:text-ink"
                  >
                    <span className="material-symbols-rounded text-[20px]" aria-hidden>
                      {enfocado ? 'left_panel_open' : 'left_panel_close'}
                    </span>
                  </button>
                  <div className="min-w-0">
                    <h2 className="truncate font-semibold text-ink">{tituloChat}</h2>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <MenuAcciones
                        ariaLabel="Cambiar contexto"
                        trigger={
                          <>
                            <span className="material-symbols-rounded text-[14px]" aria-hidden>
                              person
                            </span>
                            {contextoEtiqueta}
                          </>
                        }
                        triggerClassName="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] text-muted transition hover:border-ink hover:text-ink"
                        items={itemsNuevoChat}
                      />
                      {identidad && <IdentidadChip identidad={identidad} />}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {detalle && (
                    <MenuAcciones
                      ariaLabel="Acciones del chat"
                      trigger={
                        <span className="material-symbols-rounded text-[20px]" aria-hidden>
                          more_horiz
                        </span>
                      }
                      items={[
                        {
                          etiqueta: 'Renombrar',
                          icono: 'edit',
                          onClick: () => {
                            setRenombrando(detalle.conversacion);
                            setTituloRenombrar(detalle.conversacion.titulo);
                          },
                        },
                        {
                          etiqueta: 'Eliminar',
                          icono: 'delete',
                          peligro: true,
                          onClick: () => setEliminando(detalle.conversacion),
                        },
                      ]}
                    />
                  )}
                </div>
              </header>

              <div
                className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5"
                aria-live="polite"
                aria-busy={enviando}
              >
                {mensajes.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <SalmiAvatar size={48} />
                    <h3 className="mt-3 text-[16px] font-semibold text-ink">¿En qué te ayudo?</h3>
                    <p className="mt-1 max-w-md text-[12px] leading-relaxed text-muted">
                      {esContexto
                        ? 'Pregunta por su experiencia, su carpeta o el siguiente paso.'
                        : esEvaluador
                          ? 'Pregunta por tus solicitudes, entrevistas o evaluaciones.'
                          : esJefatura
                            ? 'Consulta el proceso, tus solicitudes y los indicadores disponibles.'
                            : 'Pregunta por la consola, las postulaciones o una persona.'}
                    </p>
                    <div className="mt-4 w-full max-w-xl">
                      <SugerenciasChat
                        sugerencias={sugerencias}
                        onElegir={(s) => void enviar(s)}
                        disabled={enviando || cargandoHilo}
                      />
                    </div>
                  </div>
                )}

                {mensajes.map((m) => {
                  const propuesta = (m.metadata?.propuesta ?? null) as PropuestaAccion | null;
                  const trazas = (m.metadata?.herramientas ?? []) as TrazaHerramienta[];
                  const resultados = (m.metadata?.resultados ?? []) as ResultadoHerramienta[];
                  const sugerenciasMensaje = (m.metadata?.sugerencias ?? []) as string[];
                  const propuestaEstado = m.metadata?.propuestaEstado as string | undefined;
                  const pendiente = Boolean(propuesta) &&
                    !propuestaEstado &&
                    (detalle?.acciones ?? []).some((a) => a.id === propuesta?.accionId);
                  const esUltimo = m.id === mensajes[mensajes.length - 1]?.id;
                  // Las herramientas de lectura ya muestran su tarjeta; la traza
                  // solo agrega valor en propuestas y errores.
                  const trazasVisibles = trazas.filter(
                    (t) => !resultados.some((r) => r.nombre === t.nombre),
                  );

                  if (m.rol === 'usuario') {
                    return (
                      <div key={m.id} className="flex justify-end">
                        <div className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-br-md border border-ink bg-ink px-3.5 py-2.5 text-[13px] leading-relaxed text-paper">
                          {m.texto}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={m.id} className="animate-fade-up flex items-start gap-2.5">
                      <SalmiAvatar size={28} className="mt-0.5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <span className="text-[12px] font-semibold text-ink">Salmi</span>
                          {m.modelo && <span className="text-[10px] text-muted2">{m.modelo}</span>}
                        </div>
                        <div className="text-[13px] leading-relaxed text-ink">
                          <Markdown texto={m.texto} />
                        </div>
                        {resultados.length > 0 && <DatosHerramienta resultados={resultados} />}
                        <TrazaHerramientas trazas={trazasVisibles} />
                        {propuesta && (
                          <PropuestaCard
                            propuesta={propuesta}
                            pendiente={pendiente}
                            resolviendo={resolviendo === propuesta.accionId}
                            estado={propuestaEstado}
                            onResolver={(permitir) => void resolverPropuesta(m.id, propuesta.accionId, permitir)}
                          />
                        )}
                        {esUltimo && sugerenciasMensaje.length > 0 && (
                          <div className="mt-2">
                            <SugerenciasChat
                              sugerencias={sugerenciasMensaje}
                              onElegir={(s) => void enviar(s)}
                              disabled={enviando || cargandoHilo}
                            />
                          </div>
                        )}
                        {m.aviso && (
                          <p className="mt-2 border-t border-line pt-2 text-[10px] leading-snug text-muted">
                            {m.aviso}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}

                {enviando && (
                  <div className="flex items-start gap-2.5">
                    <SalmiAvatar size={28} className="mt-0.5 shrink-0" />
                    <div className="inline-flex items-center gap-1.5 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-[12px] text-muted">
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
                <div className="rounded-2xl border border-line bg-paper p-2 transition focus-within:border-ink">
                  <textarea
                    rows={1}
                    value={entrada}
                    maxLength={1000}
                    disabled={cargandoHilo}
                    onChange={(e) => setEntrada(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void enviar(entrada);
                      }
                    }}
                    placeholder={
                      esContexto
                        ? 'Pregunta por esta persona…'
                        : 'Escribe un mensaje…'
                    }
                    aria-label="Mensaje para Salmi"
                    className="chat-input max-h-32 min-h-10 w-full resize-none bg-transparent px-1 py-1 text-[13px] text-ink outline-none"
                  />
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="hidden text-[10px] text-muted2 sm:inline">
                      Enter para enviar · Shift+Enter para salto
                    </span>
                    <Button
                      type="submit"
                      disabled={enviando || cargandoHilo || !entrada.trim()}
                      aria-label="Enviar mensaje"
                      title="Enviar mensaje"
                      className="h-8 px-3"
                    >
                      <span className="material-symbols-rounded text-[18px]" aria-hidden>
                        send
                      </span>
                    </Button>
                  </div>
                </div>
              </form>
            </>
          )}
        </section>
      </div>

      {personaAbierta && (
        <PersonaPicker cerrar={() => setPersonaAbierta(false)} onElegir={(persona) => void abrirPersona(persona)} />
      )}

      {eliminando && (
        <Modal titulo="Eliminar chat" cerrar={() => setEliminando(null)}>
          <p className="text-[13px] leading-relaxed text-muted">
            Se eliminarán la conversación “{eliminando.titulo}”, sus mensajes y las propuestas pendientes. Esta acción no se puede deshacer.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEliminando(null)}>
              Cancelar
            </Button>
            <button
              type="button"
              onClick={() => void eliminar(eliminando)}
              className="inline-flex h-10 items-center rounded-[10px] bg-danger px-5 text-[13px] font-medium text-paper transition hover:opacity-90"
            >
              Eliminar definitivamente
            </button>
          </div>
        </Modal>
      )}

      {renombrando && (
        <Modal
          titulo="Renombrar chat"
          cerrar={() => {
            setRenombrando(null);
            setTituloRenombrar('');
          }}
        >
          <Input
            aria-label="Nuevo título"
            value={tituloRenombrar}
            onChange={(e) => setTituloRenombrar(e.target.value)}
            maxLength={200}
          />
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setRenombrando(null);
                setTituloRenombrar('');
              }}
            >
              Cancelar
            </Button>
            <Button onClick={() => void renombrar(renombrando)} disabled={!tituloRenombrar.trim()}>
              Guardar
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// Fila del historial: tipo, fecha, último mensaje con su autor y menú de acciones.
function FilaConversacion({
  conversacion,
  activa,
  onClick,
  onRenombrar,
  onEliminar,
}: {
  conversacion: Conversacion;
  activa: boolean;
  onClick: () => void;
  onRenombrar: () => void;
  onEliminar: () => void;
}) {
  const tipo =
    conversacion.contextoTipo === 'general' || conversacion.contextoTipo === 'postulaciones'
      ? 'General'
      : 'Contexto';
  const autor = conversacion.ultimoRol === 'usuario' ? 'Tú' : 'Salmi';
  return (
    <div
      className={`mb-1 flex min-w-0 items-start gap-1 rounded-lg border transition ${
        activa ? 'border-ink bg-surface' : 'border-line bg-paper hover:bg-surface'
      }`}
    >
      <button type="button" onClick={onClick} className="min-w-0 flex-1 px-3 py-2.5 text-left">
        <div className="flex min-w-0 items-center gap-2">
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
      <MenuAcciones
        ariaLabel={`Acciones de ${conversacion.titulo}`}
        className="mr-1 mt-1"
        trigger={
          <span className="material-symbols-rounded text-[18px]" aria-hidden>
            more_horiz
          </span>
        }
        items={[
          { etiqueta: 'Renombrar', icono: 'edit', onClick: onRenombrar },
          { etiqueta: 'Eliminar', icono: 'delete', peligro: true, onClick: onEliminar },
        ]}
      />
    </div>
  );
}
