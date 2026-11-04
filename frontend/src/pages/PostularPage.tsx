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

  const vacante = vacantePorCargo(form.cargo);
  const errores = { ...erroresServidor, ...(intentado ? validarPostulacion(form) : {}) };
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
    const v = vacantePorCargo(cargo);
    setForm((f) => ({ ...f, cargo, familia: v?.familia ?? f.familia }));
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
        <section className="mx-auto max-w-[720px] px-5 py-24 lg:py-32">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Envío demo recibido</p>
          <h1 className="mt-5 font-display text-[clamp(2.8rem,5vw,4.6rem)] font-normal leading-[0.96] tracking-[-0.045em] text-ink">
            Prueba completada.
          </h1>
          <p className="mt-7 max-w-[34rem] text-[18px] leading-[1.5] text-bark">
            Los datos de prueba enviados se guardan en esta demo académica DSY1104. Este envío no es una postulación laboral ni genera revisión por reclutadores o contacto de AquaChile.
          </p>
          <p className="mt-7 text-[14px] text-bark">Código de referencia demo: <strong className="font-medium text-ink">{codigo}</strong></p>
          <Link to="/" className="mt-9 inline-flex h-12 items-center border border-ink px-6 text-[14px] font-medium text-ink transition hover:bg-ink hover:text-bone">
            Volver al inicio
          </Link>
        </section>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <section className="mx-auto grid max-w-[1200px] lg:grid-cols-[0.8fr_1.2fr]">
        <div className="px-5 py-14 lg:px-8 lg:py-20">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Proyecto académico DSY1104</p>
          <h1 className="mt-5 max-w-[9ch] font-display text-[clamp(3rem,6vw,5rem)] font-normal leading-[0.94] tracking-[-0.045em] text-ink">
            Prueba una postulación ficticia.
          </h1>
          <p className="mt-7 max-w-[30rem] text-[18px] leading-[1.5] text-bark">
            Este formulario es una demostración, no una postulación oficial a AquaChile. Usa solo datos ficticios: no ingreses información personal ni enlaces a un CV real. Los datos de prueba enviados se guardan en la demo.
          </p>
          <div className="mt-10 space-y-4 border-t border-pebble pt-6 text-[14px] text-bark">
            <p><span className="font-medium text-ink">01.</span> Completa el formulario con datos ficticios.</p>
            <p><span className="font-medium text-ink">02.</span> Envía y guarda los datos de prueba en la demo.</p>
            <p><span className="font-medium text-ink">03.</span> Obtén una confirmación demo, sin proceso de contratación.</p>
          </div>
          <a
            href="https://trabajos.aquachile.com/search/?createNewAlert=false&q="
            target="_blank"
            rel="noreferrer"
            className="mt-8 inline-block text-[14px] text-ink underline decoration-pebble underline-offset-4 hover:decoration-ink"
          >
            Postulaciones reales: portal oficial de AquaChile ↗
          </a>
          <p className="mt-10 max-w-[28rem] text-[12px] leading-[1.6] text-bark">
            No hay revisión por reclutadores ni contacto laboral desde este prototipo. Para buscar trabajo real, utiliza únicamente el portal oficial enlazado arriba.
          </p>
        </div>

        <div className="bg-linen px-5 py-10 md:px-10 lg:py-16">
          <h2 className="font-display text-[30px] font-normal tracking-[-0.03em] text-ink">Formulario de prueba</h2>
          <p className="mt-1 text-[13px] text-bark">Los campos con * son obligatorios.</p>

          {errorServidor && <div className="mt-5"><Alert look="public" tone="err">{errorServidor}</Alert></div>}
          {intentado && Object.keys(validarPostulacion(form)).length > 0 && (
            <div className="mt-5"><Alert look="public" tone="err">Revisa los campos marcados antes de enviar.</Alert></div>
          )}

          <form noValidate autoComplete="off" onSubmit={onSubmit} className="mt-7 grid gap-5 md:grid-cols-2">
            <Field look="public" label="Nombre completo" htmlFor="nombre" required error={errores.nombre} className="md:col-span-2">
              <Input look="public" {...aria('nombre')} value={form.nombre} onChange={(e) => set('nombre', e.target.value)} autoComplete="off" />
            </Field>
            <Field look="public" label="Correo" htmlFor="correo" required error={errores.correo}>
              <Input look="public" {...aria('correo')} type="email" placeholder="persona@example.test" value={form.correo} onChange={(e) => set('correo', e.target.value)} autoComplete="off" />
            </Field>
            <Field look="public" label="Teléfono" htmlFor="telefono" required error={errores.telefono}>
              <Input look="public" {...aria('telefono')} type="tel" placeholder="Teléfono ficticio" value={form.telefono} onChange={(e) => set('telefono', e.target.value)} autoComplete="off" />
            </Field>
            <Field look="public" label="Vacante de interés" htmlFor="cargo" required error={errores.cargo}>
              <Select look="public" {...aria('cargo')} value={form.cargo} onChange={(e) => elegirCargo(e.target.value)}>
                <option value="">Selecciona una vacante</option>
                {VACANTES.map((v) => (
                  <option key={v.id} value={v.cargo}>{v.cargo} · {v.ubicacion}</option>
                ))}
                <option value="Postulación espontánea">Postulación espontánea</option>
              </Select>
            </Field>
            <Field look="public" label="Tipo de cargo" htmlFor="familia" required error={errores.familia}>
              <Select look="public" {...aria('familia')} value={form.familia} onChange={(e) => set('familia', e.target.value as NuevaPostulacion['familia'])}>
                <option value="">Selecciona…</option>
                {FAMILIAS_CARGO.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </Select>
            </Field>
            {vacante && (
              <p className="md:col-span-2 -mt-2 text-[12px] text-bark">
                {vacante.area} · {vacante.ubicacion} · {vacante.jornada}
              </p>
            )}
            <Field look="public" label="Enlace ficticio de CV (opcional, nunca un CV real)" htmlFor="cvUrl" error={errores.cvUrl} className="md:col-span-2">
              <Input look="public" {...aria('cvUrl')} type="url" placeholder="https://example.test/cv-ficticio" value={form.cvUrl} onChange={(e) => set('cvUrl', e.target.value)} />
            </Field>
            <Field look="public" label="Describe un perfil ficticio" htmlFor="mensaje" error={errores.mensaje} className="md:col-span-2">
              <Textarea look="public" {...aria('mensaje')} rows={4} value={form.mensaje} onChange={(e) => set('mensaje', e.target.value)} />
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

            <label className="md:col-span-2 flex items-start gap-3 text-[13px] leading-relaxed text-bark">
              <input
                type="checkbox"
                checked={form.consentimiento}
                onChange={(e) => set('consentimiento', e.target.checked)}
                aria-invalid={Boolean(errores.consentimiento)}
                className="mt-0.5 h-4 w-4 accent-black"
              />
              <span>
                Confirmo que uso solo datos ficticios, sin datos personales ni CV real, y acepto que los datos de prueba enviados se guarden en esta demo académica, sin postulación laboral real. *
                {errores.consentimiento && <span className="mt-1 block text-xs text-danger">{errores.consentimiento}</span>}
              </span>
            </label>

            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={enviando}
                className="inline-flex h-12 items-center border border-ink px-7 text-[14px] font-medium text-ink transition hover:bg-ink hover:text-bone disabled:opacity-40"
              >
                {enviando ? 'Enviando…' : 'Enviar prueba'}
              </button>
            </div>
          </form>
        </div>
      </section>
    </PublicLayout>
  );
}
