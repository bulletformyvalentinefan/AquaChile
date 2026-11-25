// Formulario de registro y edición de candidato (RF02, RF03).
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiCandidatos } from '../api/candidatos';
import { ErrorApi, mensajeError } from '../api/cliente';
import { apiExpediente } from '../api/expediente';
import { apiSolicitudes } from '../api/solicitudes';
import { apiUsuarios } from '../api/usuarios';
import { Alert, Button, Card, Empty, Field, Input, PageHeader, Select } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { FAMILIAS_CARGO } from '../lib/catalogos';
import type { NuevoCandidato } from '../lib/types';
import { useCarga } from '../lib/useCarga';
import { validarCandidato, type Errores } from '../lib/validaciones';

const VACIO: NuevoCandidato = { nombre: '', correo: '', telefono: '', cargo: '', familia: '', tags: [] };

// Formulario para registrar o editar un candidato según el id de la ruta.
export function CandidatoFormPage() {
  const { id } = useParams();
  const editando = Boolean(id);
  const navigate = useNavigate();
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const permitido = puede(rol, 'editarCandidato');
  const { datos, cargando, error } = useCarga(() => (id ? apiCandidatos.obtener(id) : Promise.resolve(null)), [id]);
  const { datos: expediente } = useCarga(
    () => (id && permitido ? apiExpediente.obtener(id) : Promise.resolve(null)),
    [id, permitido],
  );
  const { datos: evaluadores } = useCarga(
    () => (id && permitido ? apiUsuarios.listar('evaluador') : Promise.resolve([])),
    [id, permitido],
  );
  const ultima = expediente?.solicitudes[0] ?? null;
  const [responsableId, setResponsableId] = useState('');

  const [form, setForm] = useState<NuevoCandidato>(VACIO);
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [erroresServidor, setErroresServidor] = useState<Errores<NuevoCandidato>>({});

  // Copia al formulario los datos del candidato que llegan desde la API.
  useEffect(() => {
    if (!datos) return;
    setForm({
      nombre: datos.nombre,
      correo: datos.correo,
      telefono: datos.telefono,
      cargo: datos.cargo,
      familia: datos.familia,
      tags: datos.tags ?? [],
    });
  }, [datos]);

  useEffect(() => {
    if (ultima) setResponsableId(ultima.responsableId ?? '');
  }, [ultima?.id, ultima?.responsableId]);

  if (!permitido) {
    return (
      <Alert tone="err">
        No tienes permisos para registrar o editar candidatos.{' '}
        <Link to="/candidatos" className="underline">
          Volver al listado
        </Link>
      </Alert>
    );
  }

  if (editando && cargando) return <Empty>Cargando…</Empty>;
  if (editando && error) {
    return (
      <Alert tone="err">
        {error}.{' '}
        <Link to="/candidatos" className="underline">
          Volver al listado
        </Link>
      </Alert>
    );
  }

  const errores = { ...erroresServidor, ...(intentado ? validarCandidato(form) : {}) };

  // Actualiza un campo del formulario y limpia el error que trajo el servidor.
  const set = <K extends keyof NuevoCandidato>(k: K, v: NuevoCandidato[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErroresServidor((e) => ({ ...e, [k]: undefined }));
  };
  // Props de accesibilidad para marcar un campo con error.
  const aria = (k: keyof NuevoCandidato) => ({
    id: k,
    'aria-invalid': Boolean(errores[k]),
    'aria-describedby': errores[k] ? `${k}-error` : undefined,
  });

  // Crea o actualiza el candidato y vuelve al listado si todo sale bien.
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setIntentado(true);
    if (Object.keys(validarCandidato(form)).length) return;
    setEnviando(true);
    setErrorServidor(null);
    try {
      if (id) {
        await apiCandidatos.actualizar(id, form);
        if (ultima && ultima.estado !== 'Finalizada' && responsableId !== (ultima.responsableId ?? '')) {
          await apiSolicitudes.actualizar(ultima.id, { responsableId: responsableId || null });
        }
      } else {
        await apiCandidatos.crear(form);
      }
      navigate('/candidatos');
    } catch (err) {
      setErrorServidor(mensajeError(err));
      if (err instanceof ErrorApi) setErroresServidor(err.campos);
      setEnviando(false);
    }
  }

  return (
    <>
      <PageHeader
        title={editando ? 'Editar Candidato' : 'Registrar Candidato'}
        subtitle="Los campos marcados con * son obligatorios."
        actions={
          editando && datos ? (
            <Link
              to="/asistente"
              state={{ candidatoId: datos.id }}
              className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-[10px] border-[1.5px] border-ink bg-paper px-3 text-[12px] font-medium text-ink transition hover:bg-surface"
            >
              Abrir En Salmi
            </Link>
          ) : undefined
        }
      />
      {intentado && Object.keys(validarCandidato(form)).length > 0 && <Alert tone="err">Revisa los campos marcados antes de enviar.</Alert>}
      {errorServidor && <Alert tone="err">{errorServidor}</Alert>}

      <Card>
        <form noValidate onSubmit={onSubmit} className="grid gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Datos Personales</h2>
            <p className="mt-1 text-[12px] text-muted">Cómo identificamos y contactamos a la persona.</p>
          </div>

          <Field label="Nombre" htmlFor="nombre" required error={errores.nombre} className="md:col-span-2">
            <Input {...aria('nombre')} value={form.nombre} onChange={(e) => set('nombre', e.target.value)} autoComplete="name" />
          </Field>

          <Field label="Correo" htmlFor="correo" required error={errores.correo}>
            <Input {...aria('correo')} type="email" value={form.correo} onChange={(e) => set('correo', e.target.value)} autoComplete="email" />
          </Field>

          <Field label="Teléfono" htmlFor="telefono" required error={errores.telefono}>
            <Input {...aria('telefono')} type="tel" placeholder="+56 9 1234 5678" value={form.telefono} onChange={(e) => set('telefono', e.target.value)} />
          </Field>

          <div className="md:col-span-2 border-t border-line pt-5">
            <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Datos Del Cargo</h2>
            <p className="mt-1 text-[12px] text-muted">El puesto al que postula y su familia.</p>
          </div>

          <Field label="Cargo Al Que Postula" htmlFor="cargo" required error={errores.cargo}>
            <Input {...aria('cargo')} value={form.cargo} onChange={(e) => set('cargo', e.target.value)} />
          </Field>

          <Field label="Familia De Cargo" htmlFor="familia" required error={errores.familia}>
            <Select {...aria('familia')} value={form.familia} onChange={(e) => set('familia', e.target.value as NuevoCandidato['familia'])}>
              <option value="">Selecciona…</option>
              {FAMILIAS_CARGO.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
          </Field>

          <Field label="Tags / habilidades" htmlFor="tags" className="md:col-span-2">
            <Input
              id="tags"
              value={form.tags.join(', ')}
              onChange={(e) => set('tags', e.target.value.split(',').map((t) => t.trim()).filter(Boolean))}
              placeholder="soldadura, turnos, liderazgo"
            />
            <span className="text-[11px] text-muted">Sepáralos con coma. Sirven para el banco de talentos.</span>
          </Field>

          {editando && (
            <div className="md:col-span-2 border-t border-line pt-5">
              <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Asignación</h2>
              <p className="mt-1 text-[12px] text-muted">Profesional a cargo del proceso de evaluación más reciente.</p>
              {!ultima ? (
                <p className="mt-3 text-[13px] text-muted">Sin proceso de evaluación. El responsable se asigna al crear la solicitud.</p>
              ) : ultima.estado === 'Finalizada' ? (
                <p className="mt-3 text-[13px] text-muted">Proceso finalizado · Responsable: {ultima.responsableNombre ?? 'Sin asignar'}</p>
              ) : (
                <Field label="Responsable" htmlFor="responsableId" className="mt-3">
                  <Select id="responsableId" value={responsableId} onChange={(e) => setResponsableId(e.target.value)}>
                    <option value="">Sin asignar</option>
                    {ultima.responsableId && !evaluadores?.some((u) => u.id === ultima.responsableId) && (
                      <option value={ultima.responsableId}>{ultima.responsableNombre ?? 'Responsable actual'}</option>
                    )}
                    {evaluadores?.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
                  </Select>
                </Field>
              )}
              {ultima && <p className="mt-2 text-[12px] text-muted">Proceso: {ultima.cargo} · {ultima.estado}</p>}
            </div>
          )}

          <div className="md:col-span-2 flex gap-3 justify-end border-t border-line pt-5">
            <Button variant="ghost" onClick={() => navigate(-1)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando || Boolean(ultima?.estado === 'En proceso' && !responsableId)}>
              {enviando ? 'Guardando…' : 'Guardar Candidato'}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
