// Formulario de nueva solicitud de evaluación (RF04, RF05).
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiCandidatos } from '../api/candidatos';
import { ErrorApi, mensajeError } from '../api/cliente';
import { apiSolicitudes } from '../api/solicitudes';
import { apiUsuarios } from '../api/usuarios';
import { Alert, Button, Card, Field, Input, PageHeader, Select, Textarea } from '../components/ui-legacy';
import { FAMILIAS_CARGO } from '../lib/catalogos';
import type { NuevaSolicitud } from '../lib/types';
import { useCarga } from '../lib/useCarga';
import { hoyIso, validarSolicitud, type Errores } from '../lib/validaciones';

export function SolicitudNuevaPage() {
  const navigate = useNavigate();
  const candidatos = useCarga(() => apiCandidatos.listar(), []);
  const responsables = useCarga(() => apiUsuarios.listar('evaluador'), []);

  const [form, setForm] = useState<NuevaSolicitud>({
    candidatoId: '',
    cargo: '',
    familia: '',
    fechaSolicitud: hoyIso(),
    responsableId: '',
    observaciones: '',
  });
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [erroresServidor, setErroresServidor] = useState<Errores<NuevaSolicitud>>({});

  const errores = { ...(intentado ? validarSolicitud(form) : {}), ...erroresServidor };
  const set = <K extends keyof NuevaSolicitud>(k: K, v: NuevaSolicitud[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErroresServidor((e) => ({ ...e, [k]: undefined }));
  };
  const aria = (k: keyof NuevaSolicitud) => ({
    id: k,
    'aria-invalid': Boolean(errores[k]),
    'aria-describedby': errores[k] ? `${k}-error` : undefined,
  });

  // Al elegir un candidato se proponen su cargo y familia (se pueden cambiar).
  const elegirCandidato = (id: string) => {
    const c = candidatos.datos?.find((x) => x.id === id);
    setForm((f) => ({ ...f, candidatoId: id, cargo: c?.cargo ?? f.cargo, familia: c?.familia ?? f.familia }));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setIntentado(true);
    if (Object.keys(validarSolicitud(form)).length) return;
    setEnviando(true);
    setErrorServidor(null);
    try {
      const creada = await apiSolicitudes.crear(form);
      navigate(`/solicitudes/${creada.id}`);
    } catch (err) {
      setErrorServidor(mensajeError(err));
      if (err instanceof ErrorApi) setErroresServidor(err.campos);
      setEnviando(false);
    }
  }

  const sinCandidatos = candidatos.datos?.length === 0;

  return (
    <>
      <PageHeader title="Nueva solicitud de evaluación" subtitle="Los campos marcados con * son obligatorios." />
      {(candidatos.error || responsables.error) && <Alert tone="err">{candidatos.error ?? responsables.error}</Alert>}
      {intentado && Object.keys(validarSolicitud(form)).length > 0 && <Alert tone="err">Revisa los campos marcados antes de enviar.</Alert>}
      {errorServidor && <Alert tone="err">{errorServidor}</Alert>}
      {sinCandidatos && (
        <Alert>
          No hay candidatos registrados.{' '}
          <Link to="/candidatos/nuevo" className="underline">
            Registra uno primero
          </Link>
          .
        </Alert>
      )}

      <Card>
        <form noValidate onSubmit={onSubmit} className="grid gap-5 md:grid-cols-2">
          <Field label="Candidato" htmlFor="candidatoId" required error={errores.candidatoId} className="md:col-span-2">
            <Select {...aria('candidatoId')} value={form.candidatoId} onChange={(e) => elegirCandidato(e.target.value)} disabled={candidatos.cargando}>
              <option value="">{candidatos.cargando ? 'Cargando…' : 'Selecciona…'}</option>
              {candidatos.datos?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} · {c.correo}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Cargo" htmlFor="cargo" required error={errores.cargo}>
            <Input {...aria('cargo')} value={form.cargo} onChange={(e) => set('cargo', e.target.value)} />
          </Field>

          <Field label="Familia de cargo" htmlFor="familia" required error={errores.familia}>
            <Select {...aria('familia')} value={form.familia} onChange={(e) => set('familia', e.target.value as NuevaSolicitud['familia'])}>
              <option value="">Selecciona…</option>
              {FAMILIAS_CARGO.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
          </Field>

          <Field label="Fecha de solicitud" htmlFor="fechaSolicitud" error={errores.fechaSolicitud}>
            <Input {...aria('fechaSolicitud')} type="date" value={form.fechaSolicitud} onChange={(e) => set('fechaSolicitud', e.target.value)} />
          </Field>

          <Field label="Profesional responsable" htmlFor="responsableId" error={errores.responsableId}>
            <Select {...aria('responsableId')} value={form.responsableId} onChange={(e) => set('responsableId', e.target.value)}>
              <option value="">Sin asignar</option>
              {responsables.datos?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Observaciones" htmlFor="observaciones" error={errores.observaciones} className="md:col-span-2">
            <Textarea {...aria('observaciones')} rows={3} value={form.observaciones} onChange={(e) => set('observaciones', e.target.value)} />
          </Field>

          <div className="md:col-span-2 flex gap-3 justify-end">
            <Button variant="ghost" onClick={() => navigate(-1)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando || sinCandidatos}>
              {enviando ? 'Guardando…' : 'Crear solicitud'}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
