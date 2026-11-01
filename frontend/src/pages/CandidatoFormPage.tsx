// Formulario de registro y edición de candidato (RF02, RF03).
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiCandidatos } from '../api/candidatos';
import { ErrorApi, mensajeError } from '../api/cliente';
import { useAsistenteContexto } from '../components/asistente/AsistenteContexto';
import { Alert, Button, Card, Field, Input, PageHeader, Select } from '../components/ui-legacy';
import { puede, useSesion } from '../context/SesionContext';
import { FAMILIAS_CARGO } from '../lib/catalogos';
import type { NuevoCandidato } from '../lib/types';
import { useCarga } from '../lib/useCarga';
import { validarCandidato, type Errores } from '../lib/validaciones';

const VACIO: NuevoCandidato = { nombre: '', correo: '', telefono: '', cargo: '', familia: '' };

export function CandidatoFormPage() {
  const { id } = useParams();
  const editando = Boolean(id);
  const navigate = useNavigate();
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const { datos, cargando, error } = useCarga(() => (id ? apiCandidatos.obtener(id) : Promise.resolve(null)), [id]);

  const [form, setForm] = useState<NuevoCandidato>(VACIO);
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [erroresServidor, setErroresServidor] = useState<Errores<NuevoCandidato>>({});

  useEffect(() => {
    if (!datos) return;
    setForm({
      nombre: datos.nombre,
      correo: datos.correo,
      telefono: datos.telefono,
      cargo: datos.cargo,
      familia: datos.familia,
    });
  }, [datos]);

  const { setContexto } = useAsistenteContexto();

  // La ficha del candidato también es contexto: el backend busca su última
  // solicitud o usa los datos básicos si aún no tiene evaluación.
  useEffect(() => {
    if (!id || !datos) return;
    setContexto({
      candidatoId: datos.id,
      etiqueta: datos.nombre,
      detalles: [
        { etiqueta: 'Cargo', valor: datos.cargo },
        { etiqueta: 'Familia', valor: datos.familia },
      ],
    });
    return () => setContexto({});
  }, [id, datos?.id, datos?.nombre, datos?.cargo, datos?.familia, setContexto]);

  if (!puede(rol, 'editarCandidato')) {
    return (
      <Alert tone="err">
        No tienes permisos para registrar o editar candidatos.{' '}
        <Link to="/candidatos" className="underline">
          Volver al listado
        </Link>
      </Alert>
    );
  }

  if (editando && cargando) return <p>Cargando…</p>;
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

  const errores = { ...(intentado ? validarCandidato(form) : {}), ...erroresServidor };

  const set = <K extends keyof NuevoCandidato>(k: K, v: NuevoCandidato[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErroresServidor((e) => ({ ...e, [k]: undefined }));
  };
  const aria = (k: keyof NuevoCandidato) => ({
    id: k,
    'aria-invalid': Boolean(errores[k]),
    'aria-describedby': errores[k] ? `${k}-error` : undefined,
  });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setIntentado(true);
    if (Object.keys(validarCandidato(form)).length) return;
    setEnviando(true);
    setErrorServidor(null);
    try {
      if (id) await apiCandidatos.actualizar(id, form);
      else await apiCandidatos.crear(form);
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
        title={editando ? 'Editar candidato' : 'Registrar candidato'}
        subtitle="Los campos marcados con * son obligatorios."
      />
      {intentado && Object.keys(validarCandidato(form)).length > 0 && <Alert tone="err">Revisa los campos marcados antes de enviar.</Alert>}
      {errorServidor && <Alert tone="err">{errorServidor}</Alert>}

      <Card>
        <form noValidate onSubmit={onSubmit} className="grid gap-5 md:grid-cols-2">
          <Field label="Nombre" htmlFor="nombre" required error={errores.nombre} className="md:col-span-2">
            <Input {...aria('nombre')} value={form.nombre} onChange={(e) => set('nombre', e.target.value)} autoComplete="name" />
          </Field>

          <Field label="Correo" htmlFor="correo" required error={errores.correo}>
            <Input {...aria('correo')} type="email" value={form.correo} onChange={(e) => set('correo', e.target.value)} autoComplete="email" />
          </Field>

          <Field label="Teléfono" htmlFor="telefono" required error={errores.telefono}>
            <Input {...aria('telefono')} type="tel" placeholder="+56 9 1234 5678" value={form.telefono} onChange={(e) => set('telefono', e.target.value)} />
          </Field>

          <Field label="Cargo al que postula" htmlFor="cargo" required error={errores.cargo}>
            <Input {...aria('cargo')} value={form.cargo} onChange={(e) => set('cargo', e.target.value)} />
          </Field>

          <Field label="Familia de cargo" htmlFor="familia" required error={errores.familia}>
            <Select {...aria('familia')} value={form.familia} onChange={(e) => set('familia', e.target.value as NuevoCandidato['familia'])}>
              <option value="">Selecciona…</option>
              {FAMILIAS_CARGO.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
          </Field>

          <div className="md:col-span-2 flex gap-3 justify-end">
            <Button variant="ghost" onClick={() => navigate(-1)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando}>
              {enviando ? 'Guardando…' : 'Guardar candidato'}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
