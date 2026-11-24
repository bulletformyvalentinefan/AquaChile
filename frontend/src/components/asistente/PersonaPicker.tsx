// Buscador de personas para abrir un chat nuevo con contexto.
import { useEffect, useState } from 'react';
import { apiCandidatos } from '../../api/candidatos';
import { mensajeError } from '../../api/cliente';
import { apiSolicitudes } from '../../api/solicitudes';
import { puede, useSesion } from '../../context/SesionContext';
import type { Candidato, Solicitud } from '../../lib/types';
import { Modal } from '../Modal';
import { Button, Input } from '../ui';

export interface PersonaElegida {
  candidatoId?: string;
  solicitudId?: string;
}

export function PersonaPicker({
  cerrar,
  onElegir,
}: {
  cerrar: () => void;
  onElegir: (persona: PersonaElegida) => void;
}) {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const puedeCandidatos = puede(rol, 'verCandidatos');
  const [q, setQ] = useState('');
  const [candidatos, setCandidatos] = useState<Candidato[]>([]);
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;
    const temporizador = setTimeout(async () => {
      setCargando(true);
      setError('');
      try {
        const [cs, ss] = await Promise.all([
          puedeCandidatos ? apiCandidatos.listar(q, { limit: 6 }) : Promise.resolve([] as Candidato[]),
          puede(rol, 'verSolicitudes') ? apiSolicitudes.listar({ q, limit: 6 }) : Promise.resolve([] as Solicitud[]),
        ]);
        if (!activo) return;
        setCandidatos(cs);
        setSolicitudes(ss);
      } catch (e) {
        if (activo) setError(mensajeError(e));
      } finally {
        if (activo) setCargando(false);
      }
    }, 250);

    return () => {
      activo = false;
      clearTimeout(temporizador);
    };
  }, [q, puedeCandidatos, rol]);

  return (
    <Modal titulo={puedeCandidatos ? 'Abrir chat con una persona' : 'Abrir chat con una solicitud'} cerrar={cerrar}>
      <div className="space-y-3">
        <Input
          aria-label="Buscar persona"
          placeholder="Nombre, correo o cargo…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
        />
        <p className="text-[11px] leading-snug text-muted">
          {puede(rol, 'verCandidatos')
            ? 'Elige un candidato o una solicitud. Se abrirá un chat nuevo con ese contexto.'
            : 'Elige una de tus solicitudes. Se abrirá un chat nuevo con ese contexto.'}
        </p>
        {error && <p className="text-[12px] text-danger">{error}</p>}
        {cargando && <p className="text-[12px] text-muted">Buscando…</p>}
        {!cargando && !candidatos.length && !solicitudes.length && (
          <p className="text-[12px] text-muted">No hay coincidencias.</p>
        )}

        {candidatos.length > 0 && (
          <section aria-label="Candidatos">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted2">Candidatos</p>
            <div className="space-y-1">
              {candidatos.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onElegir({ candidatoId: c.id })}
                  className="flex w-full items-center gap-2 rounded-lg border border-line bg-paper px-2.5 py-2 text-left transition hover:border-ink hover:bg-surface"
                >
                  <span className="material-symbols-rounded text-[18px] text-muted2" aria-hidden>
                    person
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-medium text-ink">{c.nombre}</span>
                    <span className="block truncate text-[11px] text-muted">
                      {c.cargo} · {c.familia}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {solicitudes.length > 0 && (
          <section aria-label="Solicitudes">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted2">Solicitudes</p>
            <div className="space-y-1">
              {solicitudes.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onElegir({ solicitudId: s.id })}
                  className="flex w-full items-center gap-2 rounded-lg border border-line bg-paper px-2.5 py-2 text-left transition hover:border-ink hover:bg-surface"
                >
                  <span className="material-symbols-rounded text-[18px] text-muted2" aria-hidden>
                    assignment
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-medium text-ink">{s.candidatoNombre}</span>
                    <span className="block truncate text-[11px] text-muted">
                      {s.cargo} · {s.estado} · {s.etapaPlanner}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <div className="flex justify-end">
          <Button variant="ghost" sm onClick={cerrar}>
            Cancelar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
