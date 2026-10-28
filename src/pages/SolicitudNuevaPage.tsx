// Formulario de 12 campos que reemplaza el Microsoft Forms del Analista.
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Card, Field, Input, PageHeader, Select, Textarea } from '../components/ui';
import { FAMILIAS_CARGO, ORIGENES, RECLUTADORES, UBICACIONES } from '../lib/constants';
import { useSolicitudes } from '../lib/SolicitudesContext';
import { SOLICITUD_VACIA, validarSolicitud } from '../lib/solicitudes';
import type { SolicitudInput } from '../lib/types';

export function SolicitudNuevaPage() {
  const navigate = useNavigate();
  const { crear } = useSolicitudes();
  const [form, setForm] = useState<SolicitudInput>(SOLICITUD_VACIA);
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);

  const errores = intentado ? validarSolicitud(form) : {};
  const set = <K extends keyof SolicitudInput>(k: K, v: SolicitudInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const aria = (k: keyof SolicitudInput) => ({
    id: k,
    'aria-invalid': Boolean(errores[k]),
    'aria-describedby': errores[k] ? `${k}-error` : undefined,
  });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setIntentado(true);
    if (Object.keys(validarSolicitud(form)).length) return;
    setEnviando(true);
    setErrorServidor(null);
    try {
      const { solicitud, erroresCarpeta } = await crear(form);
      navigate(`/solicitud/${solicitud.id}`, { state: { erroresCarpeta } });
    } catch (err) {
      setErrorServidor(err instanceof Error ? err.message : 'No se pudo guardar la solicitud');
      setEnviando(false);
    }
  }

  return (
    <>
      <PageHeader title="Nueva solicitud de evaluación" subtitle="Completa los 12 campos. Los marcados con * son obligatorios." />
      {intentado && Object.keys(errores).length > 0 && <Alert tone="err">Revisa los campos marcados antes de enviar.</Alert>}
      {errorServidor && <Alert tone="err">{errorServidor}</Alert>}

      <Card>
        <form noValidate onSubmit={onSubmit} className="grid gap-5 md:grid-cols-2">
          <Field label="1. Reclutador" htmlFor="reclutador" required error={errores.reclutador}>
            <Select {...aria('reclutador')} value={form.reclutador} onChange={(e) => set('reclutador', e.target.value as SolicitudInput['reclutador'])}>
              <option value="">Selecciona…</option>
              {RECLUTADORES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Field>

          <Field label="2. Nombre del candidato/a" htmlFor="candidato" required error={errores.candidato}>
            <Input {...aria('candidato')} value={form.candidato} onChange={(e) => set('candidato', e.target.value)} autoComplete="off" />
          </Field>

          <fieldset className="flex flex-col gap-1.5">
            <legend className="text-xs font-medium uppercase tracking-wide mb-1.5">
              3. Origen <b aria-hidden>*</b>
            </legend>
            <div className="flex gap-4 h-11 items-center">
              {ORIGENES.map((o) => (
                <label key={o} className="flex items-center gap-2 text-sm">
                  <input type="radio" name="origen" value={o} checked={form.origen === o} onChange={() => set('origen', o)} />
                  {o}
                </label>
              ))}
            </div>
            {errores.origen && <span className="text-xs text-danger">{errores.origen}</span>}
          </fieldset>

          <Field label="4. Familia de cargo" htmlFor="familia" required error={errores.familia}>
            <Select {...aria('familia')} value={form.familia} onChange={(e) => set('familia', e.target.value as SolicitudInput['familia'])}>
              <option value="">Selecciona…</option>
              {FAMILIAS_CARGO.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
          </Field>

          <Field label="5. Nombre del cargo" htmlFor="cargo" required error={errores.cargo}>
            <Input {...aria('cargo')} value={form.cargo} onChange={(e) => set('cargo', e.target.value)} />
          </Field>

          <Field label="6. Ubicación" htmlFor="ubicacion" required error={errores.ubicacion}>
            <Select {...aria('ubicacion')} value={form.ubicacion} onChange={(e) => set('ubicacion', e.target.value as SolicitudInput['ubicacion'])}>
              <option value="">Selecciona…</option>
              {UBICACIONES.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </Select>
          </Field>

          <label className="flex items-center gap-2 text-sm md:self-end md:h-11">
            <input type="checkbox" checked={form.requiereReferencias} onChange={(e) => set('requiereReferencias', e.target.checked)} />
            7. Requiere referencias
          </label>

          <Field label="8. CECO" htmlFor="ceco" required error={errores.ceco}>
            <Input {...aria('ceco')} inputMode="numeric" value={form.ceco} onChange={(e) => set('ceco', e.target.value)} />
          </Field>

          <Field label="9. CV (PDF o Word, máx. 5 MB)" htmlFor="cv" required error={errores.cv}>
            <Input {...aria('cv')} type="file" accept=".pdf,.doc,.docx" className="pt-2.5" onChange={(e) => set('cv', e.target.files?.[0] ?? null)} />
          </Field>

          <Field label="10. Descriptor de cargo (PDF o Word, máx. 5 MB)" htmlFor="descriptor" required error={errores.descriptor}>
            <Input {...aria('descriptor')} type="file" accept=".pdf,.doc,.docx" className="pt-2.5" onChange={(e) => set('descriptor', e.target.files?.[0] ?? null)} />
          </Field>

          <Field label="11. Aspectos a indagar" htmlFor="aspectos" className="md:col-span-2">
            <Textarea
              id="aspectos"
              rows={3}
              value={form.aspectos}
              onChange={(e) => set('aspectos', e.target.value)}
              placeholder="Funciones, confidencialidad, énfasis en competencias, liderazgo…"
            />
          </Field>

          {form.origen === 'Externo' && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.esReferido} onChange={(e) => set('esReferido', e.target.checked)} />
              12. ¿Es referido?
            </label>
          )}

          <div className="md:col-span-2 flex gap-3 justify-end">
            <Button variant="ghost" onClick={() => navigate(-1)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando}>
              {enviando ? 'Creando carpeta…' : 'Enviar solicitud'}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
