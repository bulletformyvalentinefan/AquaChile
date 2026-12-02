// Campanita del header: resumen de no leídos, lista y marca de leída.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiAvisos, type Aviso } from '../api/avisos';
import { mensajeError } from '../api/cliente';
import { Button } from './ui';

export function AvisosBell() {
  const navigate = useNavigate();
  const ref = useRef<HTMLDetailsElement>(null);
  const [noLeidos, setNoLeidos] = useState(0);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cargarResumen() {
    try {
      setNoLeidos((await apiAvisos.resumen()).noLeidos);
    } catch {
      // El resumen es informativo: un fallo de red no debe romper el header.
    }
  }

  useEffect(() => {
    void cargarResumen();
    const intervalo = setInterval(() => void cargarResumen(), 60_000);
    const alVolver = () => void cargarResumen();
    window.addEventListener('focus', alVolver);
    return () => {
      clearInterval(intervalo);
      window.removeEventListener('focus', alVolver);
    };
  }, []);

  async function alAbrir(e: React.SyntheticEvent<HTMLDetailsElement>) {
    if (!e.currentTarget.open) return;
    setCargando(true);
    setError(null);
    try {
      setAvisos(await apiAvisos.listar());
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setCargando(false);
    }
  }

  async function abrirAviso(aviso: Aviso) {
    try {
      if (!aviso.leida) {
        await apiAvisos.marcarLeida(aviso.id);
        setAvisos((lista) => lista.map((a) => (a.id === aviso.id ? { ...a, leida: true } : a)));
        setNoLeidos((n) => Math.max(0, n - 1));
      }
    } catch (err) {
      setError(mensajeError(err));
      return;
    }
    ref.current?.removeAttribute('open');
    if (aviso.enlace) navigate(aviso.enlace);
  }

  async function leerTodas() {
    try {
      await apiAvisos.leerTodas();
      setAvisos((lista) => lista.map((a) => ({ ...a, leida: true })));
      setNoLeidos(0);
    } catch (err) {
      setError(mensajeError(err));
    }
  }

  return (
    <details ref={ref} className="relative" onToggle={(e) => void alAbrir(e)}>
      <summary
        aria-label={noLeidos ? `Avisos, ${noLeidos} sin leer` : 'Avisos'}
        className="relative inline-flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-[10px] border border-line bg-paper text-ink [&::-webkit-details-marker]:hidden"
      >
        <span className="material-symbols-rounded text-[20px]" aria-hidden>notifications</span>
        {noLeidos > 0 && (
          <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-ink px-1 text-center text-[10px] font-semibold leading-[18px] text-paper">
            {noLeidos > 9 ? '9+' : noLeidos}
          </span>
        )}
      </summary>

      <div className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-line bg-paper shadow-xl">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <p className="text-[13px] font-semibold text-ink">Avisos</p>
          {noLeidos > 0 && (
            <Button sm variant="ghost" className="!h-7 !px-2 !text-[11px]" onClick={() => void leerTodas()}>
              Marcar todas
            </Button>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto">
          {cargando && <p className="px-4 py-4 text-[12px] text-muted">Cargando…</p>}
          {error && <p className="px-4 py-4 text-[12px] text-red-700">{error}</p>}
          {!cargando && !error && avisos.length === 0 && (
            <p className="px-4 py-6 text-[12px] text-muted">Sin avisos por ahora.</p>
          )}
          {avisos.map((aviso) => (
            <button
              key={aviso.id}
              type="button"
              onClick={() => void abrirAviso(aviso)}
              className={`block w-full border-b border-line px-4 py-3 text-left transition last:border-0 hover:bg-surface ${
                aviso.leida ? '' : 'bg-surface/60'
              }`}
            >
              <span className="flex items-start gap-2">
                {!aviso.leida && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden />}
                <span className="min-w-0">
                  <span className="block text-[12px] font-medium text-ink">{aviso.titulo}</span>
                  {aviso.cuerpo && <span className="mt-0.5 block text-[11px] leading-snug text-muted">{aviso.cuerpo}</span>}
                </span>
              </span>
            </button>
          ))}
        </div>

        <div className="border-t border-line px-4 py-2.5">
          <Button sm variant="ghost" className="!h-7 !px-2 !text-[11px]" onClick={() => { ref.current?.removeAttribute('open'); navigate('/ajustes'); }}>
            Configurar avisos
          </Button>
        </div>
      </div>
    </details>
  );
}
