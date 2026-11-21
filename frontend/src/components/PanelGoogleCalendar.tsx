import { useEffect, useState } from 'react';
import { mensajeError } from '../api/cliente';
import { cargarGoogleCalendar, crearEventoGoogle, type EntrevistaCalendar } from '../api/googleCalendar';
import { Alert, Button } from './ui';

export function PanelGoogleCalendar({
  entrevista,
  cerrar,
  onCreado,
}: {
  entrevista: EntrevistaCalendar;
  cerrar: () => void;
  onCreado?: (enlace: string) => Promise<void> | void;
}) {
  const [carga, setCarga] = useState<'cargando' | 'lista' | 'error'>('cargando');
  const [intento, setIntento] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [enlace, setEnlace] = useState('');

  useEffect(() => {
    let activo = true;
    cargarGoogleCalendar().then(
      () => { if (activo) setCarga('lista'); },
      (e: unknown) => {
        if (!activo) return;
        setCarga('error');
        setError(mensajeError(e));
      },
    );
    return () => { activo = false; };
  }, [intento]);

  async function crear() {
    setGuardando(true);
    setError('');
    try {
      const enlace = await crearEventoGoogle(entrevista);
      setEnlace(enlace);
      await onCreado?.(enlace);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section aria-label="Google Calendar" className="mb-4 space-y-2 rounded-xl border border-line bg-paper px-4 py-3 text-[13px]">
      <p>{enlace ? 'Evento disponible en Google Calendar.' : 'La entrevista ya está guardada en el Planner. Añádela a tu calendario de Google:'}</p>
      {error && <Alert tone="err">{error}</Alert>}
      <div className="flex flex-wrap items-center gap-2">
        {enlace ? (
          <a className="underline" href={enlace} target="_blank" rel="noopener noreferrer">Ver en Google Calendar</a>
        ) : carga === 'error' ? (
          <Button sm onClick={() => { setError(''); setCarga('cargando'); setIntento(intento + 1); }}>Reintentar conexión</Button>
        ) : (
          <Button sm disabled={carga !== 'lista' || guardando} onClick={() => void crear()}>
            {carga === 'cargando' ? 'Conectando con Google…' : guardando ? 'Añadiendo evento…' : 'Añadir a Google Calendar'}
          </Button>
        )}
        <Button sm variant="ghost" disabled={guardando} onClick={cerrar}>Cerrar</Button>
      </div>
    </section>
  );
}
