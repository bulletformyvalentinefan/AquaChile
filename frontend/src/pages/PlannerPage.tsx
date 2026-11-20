// Planner: tablero de 4 etapas persistido en Supabase.
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { GOOGLE_CLIENT_ID, ZONA_ENTREVISTA, type EntrevistaCalendar } from '../api/googleCalendar';
import { apiM365 } from '../api/m365';
import { apiSolicitudes } from '../api/solicitudes';
import { Alert, Button, Chip, Empty, Input, PageHeader, Select } from '../components/ui';
import { PanelPlannerM365, PanelTeamsM365 } from '../components/m365/PanelesM365';
import { PanelGoogleCalendar } from '../components/PanelGoogleCalendar';
import { useSesion } from '../context/SesionContext';
import { normalizarBusqueda } from '../lib/busqueda';
import { FAMILIAS_CARGO } from '../lib/catalogos';
import { aExpedientes, COLUMNAS, type Columna, type Expediente } from '../lib/expedientes';
import type { Rol } from '../lib/types';
import { useCarga } from '../lib/useCarga';

// Tarjetas visibles por columna antes de ofrecer "ver más".
const MAX_VISIBLES = 10;

// Mismas reglas que moverPlanner en backend/src/modules/solicitudes/solicitudes.service.ts.
// Se replican solo para avisar antes de llamar a la API; el servidor sigue validando.
// shortcut: si cambian las reglas del backend, actualizar esta función.
// Calcula si el movimiento entre columnas está permitido según el rol.
function motivoNoPermitido(e: Expediente, destino: Columna, rol: Rol): string | null {
  const desde = COLUMNAS.indexOf(e.columna);
  const hasta = COLUMNAS.indexOf(destino);
  if (hasta === desde) return null;
  if (rol !== 'admin') {
    if (hasta < desde) return 'Solo un administrador puede retroceder una etapa.';
    if (hasta > desde + 1) return 'Avanza una etapa a la vez.';
  }
  if (hasta >= 1 && !e.solicitud.responsableId) return 'Asigna un responsable antes de mover la solicitud.';
  return null;
}

// Tablero de cuatro etapas: arrastrar tarjetas mueve la solicitud de columna.
export function PlannerPage() {
  const navigate = useNavigate();
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const { datos, cargando, error, recargar } = useCarga(() => apiSolicitudes.listar({ limit: 200 }), []);
  const [q, setQ] = useState('');
  const [familia, setFamilia] = useState('');
  const [responsable, setResponsable] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [sobre, setSobre] = useState<Columna | null>(null);
  const [bloqueada, setBloqueada] = useState<{ columna: Columna; motivo: string } | null>(null);
  const [expandidas, setExpandidas] = useState<Columna[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [errorAccion, setErrorAccion] = useState('');
  const [pedirFecha, setPedirFecha] = useState<{ id: string; etapa: Columna; nombre: string; soloGoogle?: boolean } | null>(null);
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('10:00');
  const [calendario, setCalendario] = useState<'teams' | 'google' | 'local'>('teams');
  const [entrevistaGoogle, setEntrevistaGoogle] = useState<EntrevistaCalendar | null>(null);
  const recienArrastrado = useRef(false);
  const promptRef = useRef<HTMLDivElement>(null);

  const expedientes = useMemo(() => aExpedientes(datos ?? []), [datos]);

  const responsables = useMemo(
    () => [...new Set(expedientes.map((e) => e.responsable))].sort(),
    [expedientes],
  );

  const lista = useMemo(
    () =>
      expedientes.filter(
        (e) =>
          (!q || normalizarBusqueda(`${e.nombre} ${e.cargo}`).includes(normalizarBusqueda(q))) &&
          (!familia || e.familia === familia) &&
          (!responsable || e.responsable === responsable),
      ),
    [expedientes, q, familia, responsable],
  );

  // Si la columna destino queda bajo el pliegue, la fecha no debe pasar inadvertida.
  useEffect(() => {
    if (pedirFecha) promptRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [pedirFecha]);

  // Llama a la API para mover la solicitud y refresca el tablero.
  async function mover(id: string, etapa: Columna, fechaEntrevista?: string) {
    setGuardando(true);
    setErrorAccion('');
    try {
      await apiSolicitudes.moverPlanner(id, etapa, fechaEntrevista);
      setAviso(`Movida a ${etapa}`);
      await recargar();
    } catch (e) {
      setErrorAccion(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  // Expande una columna para que la tarjeta movida no quede oculta.
  function expandir(c: Columna) {
    setExpandidas((prev) => (prev.includes(c) ? prev : [...prev, c]));
  }

  // Muestra u oculta las tarjetas restantes de una columna.
  function alternar(c: Columna) {
    setExpandidas((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  }

  // Suelta la tarjeta: valida el movimiento y pide fecha si la etapa la exige.
  function soltar(destino: Columna, idSoltado?: string) {
    const id = dragId ?? idSoltado ?? null;
    setDragId(null);
    setSobre(null);
    setBloqueada(null);
    if (!id || guardando) return;
    const expediente = expedientes.find((e) => e.id === id);
    if (!expediente || expediente.columna === destino) return;

    const motivo = motivoNoPermitido(expediente, destino, rol);
    if (motivo) {
      setErrorAccion(motivo);
      return;
    }
    setErrorAccion('');
    // La columna destino se abre para que la tarjeta movida no quede oculta.
    expandir(destino);

    // Al agendar, permite elegir el calendario incluso si ya existe una fecha.
    if ((destino === 'Entrevista Agendada' && (GOOGLE_CLIENT_ID || !expediente.fechaEntrevista)) ||
        (destino === 'Entrevista Realizada' && !expediente.fechaEntrevista)) {
      setFecha(expediente.fechaEntrevista || new Intl.DateTimeFormat('sv-SE', { timeZone: ZONA_ENTREVISTA }).format(new Date()));
      setHora('10:00');
      setCalendario(expediente.fechaEntrevista ? 'local' : 'teams');
      setPedirFecha({ id: expediente.id, etapa: destino, nombre: expediente.nombre });
      return;
    }
    void mover(expediente.id, destino);
  }

  // Guarda la fecha de entrevista que se pidió antes de mover la tarjeta.
  async function confirmarFecha() {
    if (!pedirFecha || !fecha || guardando) return;
    const { id, etapa } = pedirFecha;
    if (pedirFecha.soloGoogle) {
      if (!hora) return;
      setEntrevistaGoogle({ id, fecha, hora });
      setPedirFecha(null);
      return;
    }
    if (etapa !== 'Entrevista Agendada') {
      setPedirFecha(null);
      await mover(id, etapa, fecha);
      return;
    }
    if (calendario !== 'local' && !hora) return;
    setGuardando(true);
    setAviso('');
    setErrorAccion('');
    try {
      if (calendario === 'teams') {
        await apiM365.agendar(id, fecha, hora);
        setAviso('Entrevista agendada: reunión de Teams creada.');
      } else {
        await apiSolicitudes.moverPlanner(id, etapa, fecha);
        if (calendario === 'local') {
          await apiSolicitudes.registrarEntrevista(id, { fecha, hora, calendario: 'local' });
        }
        setAviso(calendario === 'google' ? 'Entrevista guardada. Añádela a Google Calendar.' : 'Entrevista guardada en el Planner.');
        if (calendario === 'google') setEntrevistaGoogle({ id, fecha, hora });
      }
      setPedirFecha(null);
      await recargar();
    } catch (e) {
      setErrorAccion(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  // Guarda el id que se está arrastrando para poder soltarlo en otra columna.
  function alArrastrar(ev: DragEvent<HTMLDivElement>, id: string) {
    recienArrastrado.current = true;
    if (ev.dataTransfer) {
      ev.dataTransfer.setData('text/plain', id);
      ev.dataTransfer.effectAllowed = 'move';
    }
    setDragId(id);
  }

  // Limpia el estado de arrastre y evita que el clic posterior abra la ficha.
  function alTerminarArrastre() {
    // El clic posterior al arrastre no debe abrir la ficha.
    window.setTimeout(() => {
      recienArrastrado.current = false;
    }, 0);
    setDragId(null);
    setSobre(null);
    setBloqueada(null);
  }

  return (
    <div>
      <PageHeader
        title="Planner"
        subtitle="Arrastra las tarjetas entre columnas para cambiar la etapa de cada solicitud."
        actions={
          <Button variant="ghost" sm onClick={() => void recargar()} disabled={guardando}>
            Actualizar
          </Button>
        }
      />

      {aviso && (
        <p role="status" className="mb-4 text-[13px] text-muted">
          {aviso}
        </p>
      )}
      {(error || errorAccion) && (
        <Alert tone="err">
          {error ?? errorAccion}{' '}
          {error && (
            <button className="underline" onClick={() => void recargar()}>
              Reintentar
            </button>
          )}
        </Alert>
      )}

      {entrevistaGoogle && (
        <PanelGoogleCalendar
          key={`${entrevistaGoogle.id}-${entrevistaGoogle.fecha}-${entrevistaGoogle.hora}`}
          entrevista={entrevistaGoogle}
          onCreado={async (enlace) => {
            await apiSolicitudes.registrarEntrevista(entrevistaGoogle.id, {
              fecha: entrevistaGoogle.fecha,
              hora: entrevistaGoogle.hora,
              calendario: 'google',
              eventUrl: enlace,
            });
            setAviso('Entrevista registrada y notificada por correo.');
            await recargar();
          }}
          cerrar={() => setEntrevistaGoogle(null)}
        />
      )}

      {pedirFecha && (
        <div
          ref={promptRef}
          className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-[13px]"
        >
          <span>
            Fecha de entrevista para <b>{pedirFecha.nombre}</b>:
          </span>
          <Input
            type="date"
            aria-label="Fecha de entrevista"
            value={fecha}
            disabled={guardando || pedirFecha.soloGoogle}
            onChange={(e) => setFecha(e.target.value)}
            className="!h-9 !w-auto"
          />
          {pedirFecha.etapa === 'Entrevista Agendada' && (
            <>
              {!pedirFecha.soloGoogle && <Select
                aria-label="Calendario de entrevista"
                value={calendario}
                disabled={guardando}
                onChange={(e) => setCalendario(e.target.value as typeof calendario)}
                className="!h-9 !w-auto"
              >
                <option value="teams">Microsoft Teams</option>
                {GOOGLE_CLIENT_ID && <option value="google">Google Calendar</option>}
                <option value="local">Solo Planner</option>
              </Select>}
              {calendario !== 'local' && (
                <>
                  <Input
                    type="time"
                    aria-label="Hora de entrevista"
                    value={hora}
                    disabled={guardando}
                    onChange={(e) => setHora(e.target.value)}
                    className="!h-9 !w-auto"
                  />
                  {calendario === 'google' && <span className="text-muted">Hora de Santiago · 30 min</span>}
                </>
              )}
              {calendario === 'local' && (
                <Input
                  type="time"
                  aria-label="Hora de entrevista"
                  value={hora}
                  disabled={guardando}
                  onChange={(e) => setHora(e.target.value)}
                  className="!h-9 !w-auto"
                />
              )}
            </>
          )}
          <Button sm disabled={!fecha || guardando || (pedirFecha.etapa === 'Entrevista Agendada' && !hora)} onClick={() => void confirmarFecha()}>
            {pedirFecha.soloGoogle ? 'Continuar' : 'Guardar'}
          </Button>
          <Button sm variant="ghost" disabled={guardando} onClick={() => setPedirFecha(null)}>
            Cancelar
          </Button>
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        <Input
          aria-label="Buscar"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar…"
          className="!h-9 !w-auto"
        />
        <Select aria-label="Filtrar por familia" value={familia} onChange={(e) => setFamilia(e.target.value)} className="!h-9 !w-auto">
          <option value="">Todas las familias</option>
          {FAMILIAS_CARGO.map((x) => <option key={x}>{x}</option>)}
        </Select>
        <Select aria-label="Filtrar por responsable" value={responsable} onChange={(e) => setResponsable(e.target.value)} className="!h-9 !w-auto">
          <option value="">Todos los responsables</option>
          {responsables.map((x) => <option key={x}>{x}</option>)}
        </Select>
      </div>

      {cargando ? (
        <Empty>Cargando…</Empty>
      ) : (
        <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {COLUMNAS.map((est) => {
            const items = lista.filter((x) => x.columna === est);
            const activa = sobre === est;
            const invalida = bloqueada?.columna === est;
            const expandida = expandidas.includes(est);
            const visibles = expandida ? items : items.slice(0, MAX_VISIBLES);
            const restantes = items.length - visibles.length;
            return (
              <div
                key={est}
                onDragOver={(ev) => {
                  ev.preventDefault();
                  const arrastrada = dragId ? expedientes.find((x) => x.id === dragId) : null;
                  const motivo = arrastrada ? motivoNoPermitido(arrastrada, est, rol) : null;
                  if (motivo) {
                    if (bloqueada?.columna !== est || bloqueada.motivo !== motivo) setBloqueada({ columna: est, motivo });
                    if (activa) setSobre(null);
                  } else {
                    if (bloqueada) setBloqueada(null);
                    if (!activa) setSobre(est);
                  }
                }}
                onDragLeave={(ev) => {
                  const destino = ev.relatedTarget as Node | null;
                  if (destino && ev.currentTarget.contains(destino)) return;
                  if (activa) setSobre(null);
                  if (invalida) setBloqueada(null);
                }}
                onDrop={(ev) => {
                  ev.preventDefault();
                  soltar(est, ev.dataTransfer?.getData('text/plain') || undefined);
                }}
                className={`min-w-0 rounded-xl min-h-[140px] px-2 py-2 ring-1 transition duration-150 ${
                  invalida ? 'bg-danger-bg/40 ring-danger' : activa ? 'bg-surface ring-ink' : 'ring-transparent'
                }`}
              >
                <div className="mb-1 flex items-center gap-2 text-[13px] font-semibold text-ink">
                  {est}
                  <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-ink tabular-nums">
                    {items.length}
                  </span>
                  {activa && <span className="ml-auto text-[11px] font-medium text-muted">Soltar aquí</span>}
                </div>

                {invalida && (
                  <p className="mb-2 rounded-lg border border-danger/30 bg-paper px-2.5 py-1.5 text-[11px] leading-snug text-danger">
                    {bloqueada.motivo}
                  </p>
                )}

                <button
                  type="button"
                  className="flex w-full items-center gap-1.5 rounded-lg py-2 text-[13px] font-medium text-ink transition hover:bg-surface"
                  onClick={() => navigate('/solicitudes/nueva')}
                >
                  + Agregar Tarea
                </button>

                <div className="mt-1 space-y-2">
                  {items.length === 0 && <Empty>Sin Tareas</Empty>}
                  {visibles.map((e) => (
                    <div key={e.id}>
                      <TaskCard
                        e={e}
                        done={est === 'Informe enviado'}
                        arrastrando={dragId === e.id}
                        onDragStart={(ev) => alArrastrar(ev, e.id)}
                        onDragEnd={alTerminarArrastre}
                        onClick={() => {
                          if (recienArrastrado.current) return;
                          navigate(`/solicitudes/${e.id}`);
                        }}
                      />
                      {GOOGLE_CLIENT_ID && rol !== 'jefatura' && est === 'Entrevista Agendada' && e.fechaEntrevista && (
                        <Button sm variant="ghost" disabled={guardando} aria-label={`Google Calendar: ${e.nombre}`} onClick={() => {
                          setFecha(e.fechaEntrevista!);
                          setHora('10:00');
                          setCalendario('google');
                          setPedirFecha({ id: e.id, etapa: est, nombre: e.nombre, soloGoogle: true });
                        }}>
                          Google Calendar
                        </Button>
                      )}
                    </div>
                  ))}
                </div>

                {items.length > MAX_VISIBLES && (
                  <button
                    type="button"
                    onClick={() => alternar(est)}
                    aria-expanded={expandida}
                    className="mt-2 w-full rounded-lg border border-line bg-paper py-2 text-[12px] font-medium text-ink transition hover:bg-surface"
                  >
                    {expandida ? 'Mostrar Menos' : `Ver ${restantes} Más`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-2">
        <PanelPlannerM365 />
        <PanelTeamsM365 />
      </div>
    </div>
  );
}

// Tarjeta arrastrable del planner con nombre, cargo, fecha y categoría.
function TaskCard({
  e,
  done,
  arrastrando,
  onDragStart,
  onDragEnd,
  onClick,
}: {
  e: Expediente;
  done: boolean;
  arrastrando: boolean;
  onDragStart: (ev: DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onClick: () => void;
}) {
  return (
    <div
      draggable
      role="button"
      tabIndex={0}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          onClick();
        }
      }}
      className={`flex cursor-grab select-none gap-2.5 rounded-lg border border-l-[3px] bg-paper p-2.5 transition duration-150 active:cursor-grabbing hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
        arrastrando ? 'opacity-40 ring-1 ring-ink/30' : 'shadow-sm'
      } ${done ? 'border-line border-l-muted opacity-80' : 'border-line border-l-ink'}`}
    >
      <span
        className={`mt-0.5 grid flex-shrink-0 place-items-center rounded-full border-[1.5px] border-ink ${done ? 'bg-ink text-paper' : ''}`}
        style={{ width: 18, height: 18 }}
      >
        {done && <span className="material-symbols-rounded text-[12px]">check</span>}
      </span>
      <div className="min-w-0 flex-1">
        <div className={`text-sm font-semibold break-words ${done ? 'line-through text-muted font-normal' : ''}`}>{e.nombre}</div>
        <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
          <span className="material-symbols-rounded shrink-0 text-[14px]">work</span>
          <span className="min-w-0 break-words">{e.cargo}</span>
        </div>
        {e.fechaEntrevista && (
          <div className="mt-1 flex items-center gap-1.5 text-xs tabular-nums text-muted">
            <span className="material-symbols-rounded shrink-0 text-[14px]">event</span>
            <span>{e.fechaEntrevista}</span>
          </div>
        )}
        <div className="mt-2 flex items-center gap-1.5">
          {e.categoria ? (
            <Chip solid className="!h-6 !text-[11px]">{e.categoria}</Chip>
          ) : (
            <Chip className="!h-6 !text-[11px]">{e.familia}</Chip>
          )}
        </div>
      </div>
    </div>
  );
}
