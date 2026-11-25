// Edición de plantillas de correo automáticas. Los overrides viven en Postgres.
import { useEffect, useState } from 'react';
import { apiPlantillas } from '../api/plantillas';
import { mensajeError } from '../api/cliente';
import { Alert, Button, Card, Empty, Field, Input, PageHeader, Textarea } from '../components/ui';
import { useCarga } from '../lib/useCarga';

export function PlantillasPage() {
  const { datos, cargando, error, recargar } = useCarga(() => apiPlantillas.listar(), []);
  const [seleccion, setSeleccion] = useState<string>('');
  const [asunto, setAsunto] = useState('');
  const [cuerpo, setCuerpo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  const plantilla = datos?.find((p) => p.clave === seleccion) ?? null;

  useEffect(() => {
    if (!plantilla) return;
    setAsunto(plantilla.asunto || plantilla.ejemplo.split('\n')[0] || '');
    setCuerpo(plantilla.cuerpo || plantilla.ejemplo);
  }, [plantilla?.clave, plantilla?.actualizadoEn]);

  async function guardar() {
    if (!plantilla) return;
    setGuardando(true);
    setAviso(null);
    setErrorLocal(null);
    try {
      await apiPlantillas.guardar(plantilla.clave, asunto, cuerpo);
      setAviso(`Plantilla "${plantilla.nombre}" guardada.`);
      await recargar();
    } catch (e) {
      setErrorLocal(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  async function restaurar() {
    if (!plantilla) return;
    setGuardando(true);
    setErrorLocal(null);
    try {
      await apiPlantillas.eliminar(plantilla.clave);
      setAviso(`Plantilla "${plantilla.nombre}" restaurada al texto base.`);
      await recargar();
    } catch (e) {
      setErrorLocal(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) return <Empty>Cargando plantillas…</Empty>;
  if (error) return <Alert tone="err">{error}</Alert>;

  return (
    <>
      <PageHeader title="Plantillas De Comunicación" subtitle="Personaliza los correos automáticos. Las variables se reemplazan al enviar." />
      {aviso && <Alert tone="info">{aviso}</Alert>}
      {errorLocal && <Alert tone="err">{errorLocal}</Alert>}

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <Card className="p-0">
          <ul>
            {(datos ?? []).map((p) => (
              <li key={p.clave}>
                <button
                  type="button"
                  onClick={() => { setSeleccion(p.clave); setAviso(null); }}
                  className={`w-full border-b border-line px-4 py-3 text-left text-[13px] transition last:border-0 hover:bg-surface ${
                    seleccion === p.clave ? 'bg-surface font-medium' : ''
                  }`}
                >
                  <span className="block text-ink">{p.nombre}</span>
                  <span className="text-[11px] text-muted">{p.personalizada ? 'Personalizada' : 'Texto base'}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          {!plantilla ? (
            <Empty>Selecciona una plantilla.</Empty>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold text-ink">{plantilla.nombre}</h2>
                <span className="text-[11px] text-muted">Variables: {plantilla.variables.map((v) => `{{${v}}}`).join(', ')}</span>
              </div>
              <Field label="Asunto" htmlFor="plantilla-asunto" required>
                <Input id="plantilla-asunto" value={asunto} onChange={(e) => setAsunto(e.target.value)} />
              </Field>
              <Field label="Cuerpo" htmlFor="plantilla-cuerpo" className="mt-3">
                <Textarea id="plantilla-cuerpo" rows={12} value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} />
              </Field>
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                {plantilla.personalizada && (
                  <Button variant="ghost" disabled={guardando} onClick={() => void restaurar()}>
                    Restaurar texto base
                  </Button>
                )}
                <Button disabled={guardando || !asunto.trim() || !cuerpo.trim()} onClick={() => void guardar()}>
                  {guardando ? 'Guardando…' : 'Guardar plantilla'}
                </Button>
              </div>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
