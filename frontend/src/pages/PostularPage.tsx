import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ErrorApi, mensajeError } from '../api/cliente';
import { apiPostulaciones } from '../api/postulaciones';
import { PublicLayout } from '../components/PublicLayout';
import { Alert, Field, Input, Select, Textarea } from '../components/ui';
import { FAMILIAS_CARGO } from '../lib/catalogos';
import type { NuevaPostulacion } from '../lib/types';
import { validarPostulacion, type Errores } from '../lib/validaciones';
import { VACANTES, vacantePorCargo } from '../lib/vacantes';

const VACIO: NuevaPostulacion = {
  nombre: '',
  correo: '',
  telefono: '',
  cargo: '',
  familia: '',
  mensaje: '',
  cvUrl: '',
  consentimiento: false,
};

export function PostularPage() {
  const [params] = useSearchParams();
  const cargoInicial = params.get('cargo') ?? '';
  const vacanteInicial = vacantePorCargo(cargoInicial);
  const [form, setForm] = useState<NuevaPostulacion>({
    ...VACIO,
    cargo: cargoInicial,
    familia: vacanteInicial?.familia ?? '',
  });
  const [website, setWebsite] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [erroresServidor, setErroresServidor] = useState<Errores<NuevaPostulacion>>({});
  const [codigo, setCodigo] = useState<string | null>(null);

  const errores = { ...(intentado ? validarPostulacion(form) : {}), ...erroresServidor };
  const set = <K extends keyof NuevaPostulacion>(k: K, v: NuevaPostulacion[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErroresServidor((e) => ({ ...e, [k]: undefined }));
  };
  const aria = (k: keyof NuevaPostulacion) => ({
    id: k,
    'aria-invalid': Boolean(errores[k]),
    'aria-describedby': errores[k] ? `${k}-error` : undefined,
  });

  const elegirCargo = (cargo: string) => {
    const vacante = vacantePorCargo(cargo);
    setForm((f) => ({ ...f, cargo, familia: vacante?.familia ?? f.familia }));
    setErroresServidor((e) => ({ ...e, cargo: undefined }));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setIntentado(true);
    if (Object.keys(validarPostulacion(form)).length > 0) return;
    setEnviando(true);
    setErrorServidor(null);
    try {
      const respuesta = await apiPostulaciones.crear(form, website);
      setCodigo(respuesta.codigo);
    } catch (err) {
      setErrorServidor(mensajeError(err));
      if (err instanceof ErrorApi) setErroresServidor(err.campos);
    } finally {
      setEnviando(false);
    }
  }

  if (codigo) {
    return (
      <PublicLayout>
        <section className="mx-auto max-w-2xl px-5 py-24 text-center lg:py-32">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-aqua">Postulación recibida</p>
          <h1 className="mt-4 font-display text-4xl leading-tight tracking-[-0.03em] text-ocean md:text-5xl">Gracias por querer crecer con nosotros.</h1>
          <p className="mx-auto mt-6 max-w-lg text-[15px] leading-relaxed text-ink/70">
            Recibimos tus antecedentes. El equipo de Reclutamiento y Selección revisará tu postulación y te contactará si avanzas en el proceso.
          </p>
          <p className="mt-6 text-sm text-ink/60">Código de referencia: <strong className="text-ocean">{codigo}</strong></p>
          <Link to="/" className="mt-8 inline-flex h-11 items-center rounded-full bg-ocean px-6 text-sm font-semibold text-white">
            Volver al inicio
          </Link>
        </section>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <section className="mx-auto grid max-w-[1280px] gap-12 px-5 py-14 lg:grid-cols-[0.85fr_1.15fr] lg:px-8 lg:py-20">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ocean/60">Trabaja en AquaChile</p>
          <h1 className="mt-4 font-display text-4xl leading-[1.02] tracking-[-0.035em] text-ocean md:text-6xl">Postula a una oportunidad.</h1>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-ink/70">
            Cuéntanos quién eres y qué te gustaría hacer. Revisaremos tus antecedentes con confidencialidad y te contactaremos si tu perfil avanza.
          </p>
          <div className="mt-10 space-y-5 border-t border-ocean/15 pt-6 text-sm text-ink/65">
            <p><span className="font-semibold text-ocean">01.</span> Completa tus datos y el cargo de interés.</p>
            <p><span className="font-semibold text-ocean">02.</span> Revisamos tu postulación.</p>
            <p><span className="font-semibold text-ocean">03.</span> Si avanzamos, conversamos contigo.</p>
          </div>
          <p className="mt-10 text-xs leading-relaxed text-ink/50">
            Tus datos se usan exclusivamente para este proceso de selección. No compartimos tu información con terceros.
          </p>
        </div>

        <div className="bg-white p-6 shadow-[0_24px_70px_-40px_rgba(0,36,55,0.45)] md:p-9">
          <h2 className="text-xl font-semibold text-ocean">Formulario de postulación</h2>
          <p className="mt-1 text-sm text-ink/55">Los campos con * son obligatorios.</p>

          {errorServidor && <div className="mt-5"><Alert tone="err">{errorServidor}</Alert></div>}
          {intentado && Object.keys(validarPostulacion(form)).length > 0 && (
            <div className="mt-5"><Alert tone="err">Revisa los campos marcados antes de enviar.</Alert></div>
          )}

          <form noValidate onSubmit={onSubmit} className="mt-6 grid gap-5 md:grid-cols-2">
            <Field label="Nombre completo" htmlFor="nombre" required error={errores.nombre} className="md:col-span-2">
              <Input {...aria('nombre')} value={form.nombre} onChange={(e) => set('nombre', e.target.value)} autoComplete="name" />
            </Field>
            <Field label="Correo" htmlFor="correo" required error={errores.correo}>
              <Input {...aria('correo')} type="email" value={form.correo} onChange={(e) => set('correo', e.target.value)} autoComplete="email" />
            </Field>
            <Field label="Teléfono" htmlFor="telefono" required error={errores.telefono}>
              <Input {...aria('telefono')} type="tel" placeholder="+56 9 1234 5678" value={form.telefono} onChange={(e) => set('telefono', e.target.value)} autoComplete="tel" />
            </Field>
            <Field label="Vacante de interés" htmlFor="cargo" required error={errores.cargo}>
              <Select {...aria('cargo')} value={form.cargo} onChange={(e) => elegirCargo(e.target.value)}>
                <option value="">Selecciona una vacante</option>
                {VACANTES.map((v) => (
                  <option key={v.id} value={v.cargo}>{v.cargo} · {v.ubicacion}</option>
                ))}
                <option value="Postulación espontánea">Postulación espontánea</option>
              </Select>
            </Field>
            <Field label="Familia de cargo" htmlFor="familia" required error={errores.familia}>
              <Select {...aria('familia')} value={form.familia} onChange={(e) => set('familia', e.target.value as NuevaPostulacion['familia'])}>
                <option value="">Selecciona…</option>
                {FAMILIAS_CARGO.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </Select>
            </Field>
            <Field label="Enlace a tu CV (opcional)" htmlFor="cvUrl" error={errores.cvUrl} className="md:col-span-2">
              <Input {...aria('cvUrl')} type="url" placeholder="https://..." value={form.cvUrl} onChange={(e) => set('cvUrl', e.target.value)} />
            </Field>
            <Field label="Cuéntanos sobre ti" htmlFor="mensaje" error={errores.mensaje} className="md:col-span-2">
              <Textarea {...aria('mensaje')} rows={4} value={form.mensaje} onChange={(e) => set('mensaje', e.target.value)} />
            </Field>

            <input
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              name="website"
              className="hidden"
              aria-hidden
            />

            <label className="md:col-span-2 flex items-start gap-3 text-[13px] leading-relaxed text-ink/70">
              <input
                type="checkbox"
                checked={form.consentimiento}
                onChange={(e) => set('consentimiento', e.target.checked)}
                aria-invalid={Boolean(errores.consentimiento)}
                className="mt-0.5 h-4 w-4 accent-[#00344f]"
              />
              <span>
                Acepto el tratamiento de mis datos personales para el proceso de selección de AquaChile. *
                {errores.consentimiento && <span className="mt-1 block text-xs text-danger">{errores.consentimiento}</span>}
              </span>
            </label>

            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={enviando}
                className="inline-flex h-11 items-center rounded-full bg-ocean px-7 text-sm font-semibold text-white transition hover:bg-deep disabled:opacity-40"
              >
                {enviando ? 'Enviando…' : 'Enviar postulación'}
              </button>
            </div>
          </form>
        </div>
      </section>
    </PublicLayout>
  );
}
