// Preferencias de avisos: campanita, correo y destinatario alternativo.
import { useEffect, useState } from 'react';
import { apiAvisos } from '../api/avisos';
import { mensajeError } from '../api/cliente';
import { Alert, Button, Card, CardTitle, Empty, Field, Input, PageHeader } from '../components/ui';
import { useCarga } from '../lib/useCarga';

export function AjustesPage() {
  const { datos, cargando, error, recargar } = useCarga(() => apiAvisos.preferencias(), []);
  const [campanita, setCampanita] = useState(true);
  const [correo, setCorreo] = useState(true);
  const [destino, setDestino] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  useEffect(() => {
    if (!datos) return;
    setCampanita(datos.campanita);
    setCorreo(datos.correo);
    setDestino(datos.correoDestino ?? '');
  }, [datos]);

  async function guardar() {
    setGuardando(true);
    setAviso(null);
    setErrorLocal(null);
    try {
      await apiAvisos.guardarPreferencias({
        campanita,
        correo,
        correoDestino: destino.trim() || null,
      });
      setAviso('Preferencias guardadas.');
      await recargar();
    } catch (e) {
      setErrorLocal(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) return <Empty>Cargando preferencias…</Empty>;
  if (error) return <Alert tone="err">{error}</Alert>;

  return (
    <>
      <PageHeader
        title="Ajustes De Avisos"
        subtitle="Elige cómo enterarte de lo que pasa en tu bandeja de reclutamiento."
      />
      {aviso && <Alert tone="info">{aviso}</Alert>}
      {errorLocal && <Alert tone="err">{errorLocal}</Alert>}

      <Card>
        <CardTitle
          title="Notificaciones"
          description="La campanita vive en el header; el correo usa la cola de envío de la plataforma."
        />

        <div className="flex flex-col gap-4">
          <label className="flex items-start gap-2.5 text-[13px] text-ink">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-ink"
              checked={campanita}
              onChange={(e) => setCampanita(e.target.checked)}
            />
            <span>
              Mostrar avisos en la campanita
              <span className="block text-[11px] text-muted">Nuevas postulaciones, asignaciones e informes enviados.</span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 text-[13px] text-ink">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-ink"
              checked={correo}
              onChange={(e) => setCorreo(e.target.checked)}
            />
            <span>
              Enviarme también un correo
              <span className="block text-[11px] text-muted">Mismo aviso, a la dirección que elijas abajo.</span>
            </span>
          </label>

          <Field
            label="Correo para avisos"
            htmlFor="correo-avisos"
            className={correo ? '' : 'opacity-50'}
          >
            <Input
              id="correo-avisos"
              type="email"
              value={destino}
              disabled={!correo}
              placeholder={datos?.correoUsuario ?? 'tu-correo@aquachile.cl'}
              onChange={(e) => setDestino(e.target.value)}
            />
          </Field>
          <p className="text-[11px] text-muted">
            Si lo dejas vacío, se usa {datos?.correoUsuario ?? 'el correo de tu cuenta'}.
          </p>
        </div>

        <div className="mt-5 flex justify-end">
          <Button disabled={guardando} onClick={() => void guardar()}>
            {guardando ? 'Guardando…' : 'Guardar preferencias'}
          </Button>
        </div>
      </Card>
    </>
  );
}
