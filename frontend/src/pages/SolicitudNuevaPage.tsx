// Formulario de nueva solicitud de evaluación (RF04, RF05).
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiCandidatos } from '../api/candidatos';
import { ErrorApi, mensajeError } from '../api/cliente';
import { apiSolicitudes } from '../api/solicitudes';
import { apiUsuarios } from '../api/usuarios';
import { Alert, Button, Card, Field, Input, PageHeader, Select, Textarea } from '../components/ui';
import { FAMILIAS_CARGO } from '../lib/catalogos';
import type { Candidato, NuevaSolicitud } from '../lib/types';
import { useCarga } from '../lib/useCarga';
import { hoyIso, validarSolicitud, type Errores } from '../lib/validaciones';

// Crea una solicitud: busca al candidato, completa cargo y familia y asigna responsable.
export function SolicitudNuevaPage() {
  const navigate = useNavigate();
  const [busqueda, setBusqueda] = useState('');
  const [consulta, setConsulta] = useState('');
  const [seleccionado, setSeleccionado] = useState<Candidato | null>(null);
  const candidatos = useCarga(() => apiCandidatos.listar(consulta, { limit: 20 }), [consulta]);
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

  const errores = { ...erroresServidor, ...(intentado ? validarSolicitud(form) : {}) };
  // Actualiza un campo del formulario y limpia el error que trajo el servidor.
  const set = <K extends keyof NuevaSolicitud>(k: K, v: NuevaSolicitud[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErroresServidor((e) => ({ ...e, [k]: undefined }));
  };
  // Props de accesibilidad para marcar un campo con error.
  const aria = (k: keyof NuevaSolicitud) => ({
    id: k,
    'aria-invalid': Boolean(errores[k]),
    'aria-describedby': errores[k] ? `${k}-error` : undefined,
  });

  // Al elegir un candidato se proponen su cargo y familia (se pueden cambiar).
  const elegirCandidato = (id: string) => {
    const c = candidatos.datos?.find((x) => x.id === id);
    setSeleccionado(c ?? null);
    setForm((f) => ({ ...f, candidatoId: id, cargo: c?.cargo ?? f.cargo, familia: c?.familia ?? f.familia }));
  };

  // Valida el formulario y crea la solicitud; luego abre su detalle.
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

  const sinCandidatos = !consulta && candidatos.datos?.length === 0 && !seleccionado;

  return (
    <>
      <PageHeader title="Nueva Solicitud De Evaluación" subtitle="Los campos marcados con * son obligatorios." />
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
          <div className="md:col-span-2">
            <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Candidato</h2>
            <p className="mt-1 text-[12px] text-muted">Busca la persona registrada y confirma el puesto.</p>
          </div>

          <Field label="Buscar Candidato Por Nombre O Correo" htmlFor="busquedaCandidato" className="md:col-span-2">
            <div className="flex gap-2">
              <Input id="busquedaCandidato" value={busqueda} maxLength={120} onChange={(e) => setBusqueda(e.target.value)} onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); setConsulta(busqueda.trim()); }
              }} />
              <Button onClick={() => setConsulta(busqueda.trim())}>Buscar Candidatos</Button>
            </div>
            <p className="text-sm text-muted">Hasta 20 coincidencias. Refina la búsqueda por nombre o correo.</p>
            {!candidatos.cargando && consulta && candidatos.datos?.length === 0 && <p>No hay coincidencias.</p>}
          </Field>
          <Field label="Candidato" htmlFor="candidatoId" required error={errores.candidatoId} className="md:col-span-2">
            <Select {...aria('candidatoId')} value={form.candidatoId} onChange={(e) => elegirCandidato(e.target.value)} disabled={candidatos.cargando}>
              <option value="">{candidatos.cargando ? 'Cargando…' : 'Selecciona…'}</option>
              {seleccionado && !candidatos.datos?.some((c) => c.id === seleccionado.id) &&
                <option value={seleccionado.id}>{seleccionado.nombre} · {seleccionado.correo}</option>}
              {candidatos.datos?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} · {c.correo}
                </option>
              ))}
            </Select>
          </Field>

          <div className="md:col-span-2 border-t border-line pt-5">
            <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Datos De La Solicitud</h2>
            <p className="mt-1 text-[12px] text-muted">Cargo, responsable y contexto para la evaluación.</p>
          </div>

          <Field label="Cargo" htmlFor="cargo" required error={errores.cargo}>
            <Input {...aria('cargo')} value={form.cargo} onChange={(e) => set('cargo', e.target.value)} />
          </Field>

          <Field label="Familia De Cargo" htmlFor="familia" required error={errores.familia}>
            <Select {...aria('familia')} value={form.familia} onChange={(e) => set('familia', e.target.value as NuevaSolicitud['familia'])}>
              <option value="">Selecciona…</option>
              {FAMILIAS_CARGO.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
          </Field>

          <Field label="Fecha De Solicitud" htmlFor="fechaSolicitud" error={errores.fechaSolicitud}>
            <Input {...aria('fechaSolicitud')} type="date" value={form.fechaSolicitud} onChange={(e) => set('fechaSolicitud', e.target.value)} />
          </Field>

          <Field label="Profesional Responsable" htmlFor="responsableId" error={errores.responsableId}>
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

          <div className="md:col-span-2 flex gap-3 justify-end border-t border-line pt-5">
            <Button variant="ghost" onClick={() => navigate(-1)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando || sinCandidatos}>
              {enviando ? 'Guardando…' : 'Crear Solicitud'}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
