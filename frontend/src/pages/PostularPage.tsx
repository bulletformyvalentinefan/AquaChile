import { useEffect, useState, type FormEvent } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { ErrorApi, mensajeError } from '../api/cliente';
import { apiPostulaciones } from '../api/postulaciones';
import { apiEmpleos } from '../api/s1';
import { PublicLayout } from '../components/PublicLayout';
import { Alert, AnchorButton, Button, Empty, Field, Input, LinkButton, Select, Textarea } from '../components/ui';
import { FAMILIAS_CARGO } from '../lib/catalogos';
import type { NuevaPostulacion } from '../lib/types';
import { useCarga } from '../lib/useCarga';
import { validarPostulacion, type Errores } from '../lib/validaciones';
import { VACANTES, vacantePorCargo } from '../lib/vacantes';

const VACIO: NuevaPostulacion = {
  nombre: '',
  correo: '',
  telefono: '',
  cargo: '',
  familia: '',
  fuente: 'portal',
  campana: '',
  respuestasFiltro: {},
  mensaje: '',
  cvArchivo: null,
  consentimiento: false,
};

const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY ?? '').trim();

declare global {
  interface Window {
    turnstile?: {
      render: (
        contenedor: HTMLElement | string,
        opciones: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          callback: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        },
      ) => string;
    };
  }
}

// Página de postulación pública: formulario, validación y pantalla de confirmación.
export function PostularPage() {
  const [params] = useSearchParams();
  const { requisicionId } = useParams();
  const {
    datos: requisicion,
    cargando: cargandoRequisicion,
    error: errorRequisicion,
    recargar: recargarRequisicion,
  } = useCarga(
    () => (requisicionId ? apiEmpleos.obtener(requisicionId) : Promise.resolve(null)),
    [requisicionId],
  );
  const cargoInicial = params.get('cargo') ?? '';
  const vacanteInicial = vacantePorCargo(cargoInicial);
  const fuenteInicial = params.get('utm_source') || params.get('fuente') || 'portal';
  const campanaInicial = params.get('utm_campaign') || '';
  const [form, setForm] = useState<NuevaPostulacion>({
    ...VACIO,
    cargo: cargoInicial,
    familia: vacanteInicial?.familia ?? '',
    fuente: fuenteInicial,
    campana: campanaInicial,
  });
  // Al cambiar de vacante o volver al formulario general, no se arrastra el estado anterior.
  useEffect(() => {
    setForm({
      ...VACIO,
      cargo: cargoInicial,
      familia: vacanteInicial?.familia ?? '',
      fuente: fuenteInicial,
      campana: campanaInicial,
    });
    setCodigo(null);
    setIntentado(false);
    setErrorServidor(null);
    setErroresServidor({});
    // `vacanteInicial` se deriva de `cargoInicial`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requisicionId, cargoInicial]);

  useEffect(() => {
    if (!requisicion) return;
    setForm((f) => ({
      ...f,
      cargo: requisicion.cargo,
      familia: requisicion.familia as NuevaPostulacion['familia'],
      requisicionId: requisicion.id,
    }));
  }, [requisicion]);
  const [website, setWebsite] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [erroresServidor, setErroresServidor] = useState<Errores<NuevaPostulacion>>({});
  const [codigo, setCodigo] = useState<string | null>(null);

  // Turnstile: se carga una vez y se vuelve a renderizar al cambiar de vacante.
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let cancelado = false;
    const contenedor = document.getElementById('turnstile-postulacion');
    if (!contenedor) return;

    const render = () => {
      if (cancelado || !window.turnstile || !contenedor) return;
      contenedor.innerHTML = '';
      setTurnstileToken('');
      window.turnstile.render(contenedor, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: 'light',
        callback: (token) => setTurnstileToken(token),
        'expired-callback': () => setTurnstileToken(''),
        'error-callback': () => setTurnstileToken(''),
      });
    };

    if (window.turnstile) {
      render();
      return () => { cancelado = true; };
    }

    const existente = document.querySelector<HTMLScriptElement>('script[data-turnstile]');
    if (existente) {
      existente.addEventListener('load', render);
      return () => {
        cancelado = true;
        existente.removeEventListener('load', render);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.dataset.turnstile = 'true';
    script.addEventListener('load', render);
    document.head.appendChild(script);
    return () => {
      cancelado = true;
      script.removeEventListener('load', render);
    };
  }, [requisicionId]);

  const vacante = vacantePorCargo(form.cargo);
  const errores = { ...erroresServidor, ...(intentado ? validarPostulacion(form) : {}) };
  // Actualiza un campo del formulario y limpia el error que trajo el servidor.
  const set = <K extends keyof NuevaPostulacion>(k: K, v: NuevaPostulacion[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErroresServidor((e) => ({ ...e, [k]: undefined }));
  };
  // Props de accesibilidad para marcar un campo con error.
  const aria = (k: keyof NuevaPostulacion) => ({
    id: k,
    'aria-invalid': Boolean(errores[k]),
    'aria-describedby': errores[k] ? `${k}-error` : undefined,
  });

  // Al elegir un cargo propone su familia; el usuario puede cambiarla.
  const elegirCargo = (cargo: string) => {
    const v = vacantePorCargo(cargo);
    setForm((f) => ({ ...f, cargo, familia: v?.familia ?? f.familia }));
    setErroresServidor((e) => ({ ...e, cargo: undefined }));
  };

  // Valida y envía la postulación; si sale bien muestra el código de referencia.
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setIntentado(true);
    if (Object.keys(validarPostulacion(form)).length > 0) return;
    const preguntas = requisicion?.filtros ?? [];
    if (preguntas.some((f) => form.respuestasFiltro?.[f.id] === undefined)) {
      setErrorServidor('Responde todas las preguntas de la vacante.');
      return;
    }
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setErrorServidor('Completa la verificación anti-bot antes de enviar.');
      return;
    }
    setEnviando(true);
    setErrorServidor(null);
    try {
      const respuesta = await apiPostulaciones.crear(form, website, turnstileToken);
      setCodigo(respuesta.codigo);
    } catch (err) {
      setErrorServidor(mensajeError(err));
      if (err instanceof ErrorApi) setErroresServidor(err.campos);
    } finally {
      setEnviando(false);
    }
  }

  if (requisicionId && cargandoRequisicion) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-[720px] px-5 py-24">
          <Empty>Cargando vacante…</Empty>
        </div>
      </PublicLayout>
    );
  }

  if (requisicionId && (errorRequisicion || !requisicion)) {
    return (
      <PublicLayout>
        <section className="mx-auto max-w-[720px] px-5 py-24">
          <Alert look="public" tone="err">La vacante no está disponible o dejó de estar publicada.</Alert>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button look="public" type="button" variant="ghost" onClick={() => void recargarRequisicion()}>
              Reintentar
            </Button>
            <LinkButton to="/empleos" look="public">Ver otras vacantes</LinkButton>
          </div>
        </section>
      </PublicLayout>
    );
  }

  if (requisicion && !(FAMILIAS_CARGO as readonly string[]).includes(requisicion.familia)) {
    return (
      <PublicLayout>
        <section className="mx-auto max-w-[720px] px-5 py-24">
          <Alert look="public" tone="err">Esta vacante tiene un tipo de cargo inválido. Contacta al equipo de reclutamiento.</Alert>
          <LinkButton to="/empleos" look="public" className="mt-5">Ver otras vacantes</LinkButton>
        </section>
      </PublicLayout>
    );
  }

  if (codigo) {
    return (
      <PublicLayout>
        <section className="mx-auto max-w-[720px] px-5 py-24 lg:py-32">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Postulación recibida</p>
          <h1 className="mt-5 font-display text-[clamp(2.8rem,5vw,4.6rem)] font-normal leading-[0.96] tracking-[-0.045em] text-ink">
            Gracias por querer crecer con nosotros.
          </h1>
          <p className="mt-7 max-w-[34rem] text-[18px] leading-[1.5] text-bark">
            Recibimos tu postulación. El equipo de reclutamiento revisará tus antecedentes y te contactará si avanzas en el proceso.
          </p>
          <p className="mt-7 text-[14px] text-bark">Código de referencia: <strong className="font-medium text-ink">{codigo}</strong></p>
          <LinkButton to="/" look="public" className="mt-9 !h-12 !px-6">
            Volver al inicio
          </LinkButton>
        </section>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <section className="mx-auto grid max-w-[1200px] lg:grid-cols-[0.8fr_1.2fr]">
        <div className="px-5 py-14 lg:px-8 lg:py-20">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Trabaja en AquaChile</p>
          <h1 className="mt-5 max-w-[9ch] font-display text-[clamp(3rem,6vw,5rem)] font-normal leading-[0.94] tracking-[-0.045em] text-ink">
            Postula a una oportunidad.
          </h1>
          <p className="mt-7 max-w-[30rem] text-[18px] leading-[1.5] text-bark">
            Completa tus datos y el cargo de interés para participar en el proceso de selección.
          </p>
          <div className="mt-10 space-y-4 border-t border-pebble pt-6 text-[14px] text-bark">
            <p><span className="font-medium text-ink">01.</span> Completa tus datos y el cargo de interés.</p>
            <p><span className="font-medium text-ink">02.</span> Revisamos tu postulación.</p>
            <p><span className="font-medium text-ink">03.</span> Si avanzamos, conversamos contigo.</p>
          </div>
          <AnchorButton
            href="https://trabajos.aquachile.com/search/?createNewAlert=false&q="
            target="_blank"
            rel="noreferrer"
            look="public"
            className="mt-8"
          >
            Ver todas las ofertas vigentes ↗
          </AnchorButton>
          <p className="mt-10 max-w-[28rem] text-[12px] leading-[1.6] text-bark">
            Tus datos se usarán exclusivamente para evaluar tu postulación. Puedes solicitar acceso, rectificación o eliminación desde el portal de seguimiento.
          </p>
        </div>

        <div className="bg-linen px-5 py-10 md:px-10 lg:py-16">
          <h2 className="font-display text-[30px] font-normal tracking-[-0.03em] text-ink">Formulario de postulación</h2>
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
              <Input look="public" {...aria('correo')} type="email" value={form.correo} onChange={(e) => set('correo', e.target.value)} autoComplete="off" />
            </Field>
            <Field look="public" label="Teléfono" htmlFor="telefono" required error={errores.telefono}>
              <Input look="public" {...aria('telefono')} type="tel" placeholder="+56 9 1234 5678" value={form.telefono} onChange={(e) => set('telefono', e.target.value)} autoComplete="off" />
            </Field>
            <Field look="public" label="Vacante de interés" htmlFor="cargo" required error={errores.cargo}>
              {requisicion ? (
                <Input look="public" {...aria('cargo')} value={`${requisicion.titulo} · ${requisicion.cargo}`} readOnly />
              ) : (
                <Select look="public" {...aria('cargo')} value={form.cargo} onChange={(e) => elegirCargo(e.target.value)}>
                  <option value="">Selecciona una vacante</option>
                  {VACANTES.map((v) => (
                    <option key={v.id} value={v.cargo}>{v.cargo} · {v.ubicacion}</option>
                  ))}
                  <option value="Postulación espontánea">Postulación espontánea</option>
                </Select>
              )}
            </Field>
            {(requisicion || vacante) ? (
              <p className="self-end pb-2 text-[13px] text-bark">
                Tipo de cargo: <span className="font-medium text-ink">{requisicion?.familia ?? vacante?.familia}</span>
              </p>
            ) : form.cargo ? (
              <Field look="public" label="Categoría del cargo" htmlFor="familia" required error={errores.familia}>
                <Select look="public" {...aria('familia')} value={form.familia} onChange={(e) => set('familia', e.target.value as NuevaPostulacion['familia'])}>
                  <option value="">Selecciona…</option>
                  {FAMILIAS_CARGO.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </Select>
              </Field>
            ) : null}
            {vacante && (
              <p className="md:col-span-2 -mt-2 text-[12px] text-bark">
                {vacante.area} · {vacante.ubicacion} · {vacante.jornada}
              </p>
            )}
            {(requisicion?.filtros ?? []).length ? (
              <fieldset className="md:col-span-2 rounded-lg border border-pebble bg-paper px-4 py-3">
                <legend className="px-1 text-[13px] font-medium text-ink">Preguntas de la vacante</legend>
                <div className="mt-2 space-y-3">
                  {(requisicion?.filtros ?? []).map((filtro) => (
                    <fieldset key={filtro.id}>
                      <legend className="text-[13px] text-ink">{filtro.pregunta}</legend>
                      <div className="mt-1 flex gap-4 text-[13px] text-bark">
                        {[true, false].map((valor) => (
                          <label key={String(valor)} className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              name={`filtro-${filtro.id}`}
                              checked={form.respuestasFiltro?.[filtro.id] === valor}
                              onChange={() => set('respuestasFiltro', { ...(form.respuestasFiltro ?? {}), [filtro.id]: valor })}
                            />
                            {valor ? 'Sí' : 'No'}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                </div>
              </fieldset>
            ) : null}
            <Field look="public" label="Currículum (PDF o Word)" htmlFor="cvArchivo" required error={errores.cvArchivo} className="md:col-span-2">
              <Input
                look="public"
                {...aria('cvArchivo')}
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="!h-auto !py-2.5 text-[13px]"
                onChange={(e) => set('cvArchivo', e.target.files?.[0] ?? null)}
              />
            </Field>
            <Field look="public" label="Cuéntanos sobre ti" htmlFor="mensaje" error={errores.mensaje} className="md:col-span-2">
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

            {TURNSTILE_SITE_KEY && (
              <div className="md:col-span-2">
                <div id="turnstile-postulacion" />
              </div>
            )}

            <label className="md:col-span-2 flex items-start gap-3 text-[13px] leading-relaxed text-bark">
              <input
                type="checkbox"
                checked={form.consentimiento}
                onChange={(e) => set('consentimiento', e.target.checked)}
                aria-invalid={Boolean(errores.consentimiento)}
                className="mt-0.5 h-4 w-4 accent-black"
              />
              <span>
                Acepto el tratamiento de mis datos personales para este proceso de selección. *
                {errores.consentimiento && <span className="mt-1 block text-xs text-danger">{errores.consentimiento}</span>}
              </span>
            </label>

            <div className="md:col-span-2 flex justify-end">
              <Button
                look="public"
                type="submit"
                disabled={enviando}
                className="!h-12 !px-7"
              >
                {enviando ? 'Enviando…' : 'Enviar postulación'}
              </Button>
            </div>
          </form>
        </div>
      </section>
    </PublicLayout>
  );
}
