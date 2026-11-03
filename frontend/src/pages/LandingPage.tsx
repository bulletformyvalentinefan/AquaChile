import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { AREAS, VACANTES } from '../lib/vacantes';

const PASOS = [
  ['01', 'Datos ficticios', 'Completa el formulario de prueba sin datos personales ni CV real.'],
  ['02', 'Envío demo', 'Los datos de prueba enviados se guardan en el prototipo académico.'],
  ['03', 'Confirmación', 'Obtienes un código demo, no una revisión por reclutadores ni una entrevista.'],
  ['04', 'Empleo real', 'Para postular de verdad, utiliza el portal oficial de empleos de AquaChile.'],
];

const PASTEL = { mint: 'bg-mint', blush: 'bg-blush', peach: 'bg-peach' };

export function LandingPage() {
  return (
    <PublicLayout>
      <section className="mx-auto grid max-w-[1200px] lg:grid-cols-[1.05fr_0.95fr]">
        <div className="flex flex-col justify-center px-5 py-16 lg:px-8 lg:py-24">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Demo académica DSY1104 · No oficial</p>
          <h1 className="mt-6 max-w-[10ch] font-display text-[clamp(3.4rem,7.5vw,6.2rem)] font-normal leading-[0.92] tracking-[-0.045em] text-ink">
            Explora una demo inspirada en el sur.
          </h1>
          <p className="mt-7 max-w-[34rem] text-[19px] leading-[1.45] tracking-[-0.02em] text-bark">
            Prototipo académico inspirado en AquaChile para explorar un flujo de reclutamiento simulado. No representa a la empresa ni recibe postulaciones laborales reales. Usa solo datos ficticios.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-6">
            <Link to="/postular" className="inline-flex h-12 items-center border border-ink px-6 text-[14px] font-medium text-ink transition hover:bg-ink hover:text-bone">
              Probar formulario demo <span aria-hidden>→</span>
            </Link>
            <a href="#vacantes" className="text-[14px] text-ink underline decoration-pebble underline-offset-4 hover:decoration-ink">
              Ver ejemplos de vacantes
            </a>
          </div>
          <dl className="mt-16 grid max-w-[34rem] grid-cols-3 gap-5 border-t border-pebble pt-6">
            {[
              ['DSY1104', 'Proyecto académico'],
              ['Demo', 'Sin contratación'],
              ['Ficticios', 'Datos de prueba'],
            ].map(([valor, label]) => (
              <div key={label}>
                <dt className="text-[12px] text-bark">{label}</dt>
                <dd className="mt-1 font-display text-[26px] leading-none tracking-[-0.04em] text-ink">{valor}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="relative min-h-[520px] bg-linen lg:min-h-[780px]">
          <picture>
            <source
              type="image/webp"
              srcSet="/img/personaconsalmonvertical-800.webp 800w, /img/personaconsalmonvertical-1200.webp 1200w, /img/personaconsalmonvertical-1707.webp 1707w"
              sizes="(min-width: 1024px) 50vw, 100vw"
            />
            <img
              src="/img/personaconsalmonvertical.jpg"
              alt="Persona preparando salmón en una cocina"
              width={1707}
              height={2560}
              fetchPriority="high"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </picture>
        </div>
      </section>

      <section id="empresa" className="bg-linen">
        <div className="mx-auto grid max-w-[1200px] gap-12 px-5 py-20 lg:grid-cols-[0.85fr_1.15fr] lg:px-8 lg:py-28">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Empresa de referencia</p>
            <h2 className="mt-5 max-w-[12ch] font-display text-[clamp(2.4rem,4vw,3.6rem)] font-normal leading-[0.98] tracking-[-0.04em] text-ink">
              Una referencia del sur de Chile.
            </h2>
          </div>
          <div>
            <p className="max-w-[42rem] text-[21px] leading-[1.4] tracking-[-0.02em] text-ink">
              AquaChile es la empresa de referencia para este ejercicio académico sobre reclutamiento. Su actividad abarca la producción de salmones, desde la genética y el agua dulce hasta el proceso del producto.
            </p>
            <p className="mt-6 max-w-[42rem] text-[15px] leading-[1.6] text-bark">
              Los contenidos e imágenes se utilizan como contexto de la demostración. Este sitio no es una comunicación corporativa ni un canal oficial de contratación.
            </p>
            <p className="mt-8 text-[15px] leading-[1.6] text-bark">
              La demostración utiliza referencias de la Araucanía, Los Ríos, Los Lagos, Aysén y Magallanes.
            </p>
          </div>
        </div>
      </section>

      <section id="areas" className="mx-auto max-w-[1200px] px-5 py-20 lg:px-8 lg:py-28">
        <div className="grid gap-6 md:grid-cols-[1fr_0.7fr] md:items-end">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Áreas de referencia</p>
            <h2 className="mt-5 max-w-[12ch] font-display text-[clamp(2.4rem,4vw,3.6rem)] font-normal leading-[0.98] tracking-[-0.04em] text-ink">
              Áreas para explorar.
            </h2>
          </div>
          <p className="max-w-[25rem] text-[15px] leading-[1.6] text-bark md:justify-self-end">
            Explora las áreas como contexto de la demo. Los enlaces de ofertas llevan al portal oficial externo para buscar empleo real.
          </p>
        </div>

        <div className="mt-14 grid gap-x-10 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
          {AREAS.map((area) => (
            <article key={area.nombre} className="border-t border-pebble pt-5">
              <span className={`inline-flex h-10 w-10 items-center justify-center rounded-full ${PASTEL[area.pastel]}`}>
                <span className="material-symbols-rounded text-[20px] text-ink" aria-hidden>{area.icono}</span>
              </span>
              <h3 className="mt-5 text-[21px] font-medium leading-tight tracking-[-0.025em] text-ink">{area.nombre}</h3>
              <p className="mt-2 text-[14px] leading-[1.55] text-bark">{area.descripcion}</p>
              <a href={`https://trabajos.aquachile.com/search/?createNewAlert=false&q=${encodeURIComponent(area.nombre)}`} target="_blank" rel="noreferrer" className="mt-4 inline-block text-[14px] text-ink underline decoration-pebble underline-offset-4 hover:decoration-ink">
                Ofertas del área en portal oficial ↗
              </a>
            </article>
          ))}
        </div>
      </section>

      <section id="vacantes" className="bg-linen">
        <div className="mx-auto max-w-[1200px] px-5 py-20 lg:px-8 lg:py-28">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Ejemplos para la demo</p>
              <h2 className="mt-5 font-display text-[clamp(2.4rem,4vw,3.6rem)] font-normal leading-[0.98] tracking-[-0.04em] text-ink">
                Explora ejemplos de vacantes.
              </h2>
            </div>
            <a
              href="https://trabajos.aquachile.com/search/?createNewAlert=false&q="
              target="_blank"
              rel="noreferrer"
              className="text-[14px] text-ink underline decoration-pebble underline-offset-4 hover:decoration-ink"
            >
              Ofertas reales: portal oficial ↗
            </a>
          </div>

          <div className="mt-12 grid gap-x-12 gap-y-10 md:grid-cols-2">
            {VACANTES.map((v) => (
              <article key={v.id} className="border-t border-pebble pt-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-[21px] font-medium leading-tight tracking-[-0.025em] text-ink">{v.cargo}</h3>
                    <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-bark">{v.area} · {v.ubicacion}</p>
                  </div>
                  <span className="shrink-0 text-[12px] text-bark">{v.jornada}</span>
                </div>
                <p className="mt-4 max-w-[30rem] text-[14px] leading-[1.55] text-bark">{v.descripcion}</p>
                <div className="mt-5 flex flex-wrap items-center gap-5">
                  <Link to={`/postular?cargo=${encodeURIComponent(v.cargo)}`} className="text-[14px] text-ink underline decoration-pebble underline-offset-4 hover:decoration-ink">
                    Probar con esta vacante
                  </Link>
                  <a href={v.jobUrl} target="_blank" rel="noreferrer" className="text-[14px] text-bark underline decoration-pebble underline-offset-4 hover:text-ink hover:decoration-ink">
                    Consultar en portal oficial ↗
                  </a>
                </div>
              </article>
            ))}
          </div>
          <p className="mt-10 max-w-[42rem] text-[12px] leading-[1.6] text-bark">
            Referencias de ofertas del 31/10/2026 usadas como ejemplos, no actualizadas en tiempo real. Los formularios locales solo guardan datos ficticios de prueba. Para confirmar vigencia y postular de verdad, utiliza los enlaces al portal oficial de AquaChile.
          </p>
        </div>
      </section>

      <section id="proceso" className="mx-auto max-w-[1200px] px-5 py-20 lg:px-8 lg:py-28">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Cómo probar la demo</p>
        <h2 className="mt-5 max-w-[14ch] font-display text-[clamp(2.4rem,4vw,3.6rem)] font-normal leading-[0.98] tracking-[-0.04em] text-ink">
          Una simulación, no una contratación.
        </h2>
        <div className="mt-14 grid gap-8 md:grid-cols-4">
          {PASOS.map(([numero, titulo, texto]) => (
            <article key={numero} className="border-t border-pebble pt-5">
              <span className="font-display text-[30px] leading-none tracking-[-0.04em] text-ink">{numero}</span>
              <h3 className="mt-5 text-[17px] font-medium text-ink">{titulo}</h3>
              <p className="mt-2 text-[14px] leading-[1.55] text-bark">{texto}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-linen">
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 py-20 lg:grid-cols-[0.9fr_1.1fr] lg:px-8 lg:py-28">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Contexto del proyecto</p>
            <h2 className="mt-5 max-w-[12ch] font-display text-[clamp(2.4rem,4vw,3.6rem)] font-normal leading-[0.98] tracking-[-0.04em] text-ink">
              Un recorrido ilustrativo.
            </h2>
            <p className="mt-6 max-w-[30rem] text-[15px] leading-[1.65] text-bark">
              Las imágenes ilustran el contexto productivo que inspira este ejercicio académico: el agua, las plantas y las personas del sur de Chile.
            </p>
            <p className="mt-4 max-w-[30rem] text-[15px] leading-[1.65] text-bark">
              El prototipo permite practicar un flujo digital con datos ficticios, sin intervenir en procesos reales de la empresa.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <figure>
              <picture>
                <source type="image/webp" srcSet="/img/salmondesdelejosvertical-800.webp" />
                <img
                  src="/img/salmondesdelejosvertical.jpg"
                  alt="Detalle de salmón sobre una tabla de madera"
                  width={1707}
                  height={2560}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[3/4] w-full object-cover"
                />
              </picture>
              <figcaption className="mt-3 text-[11px] uppercase tracking-[0.14em] text-bark">Oficio y cuidado</figcaption>
            </figure>
            <figure className="mt-12">
              <picture>
                <source type="image/webp" srcSet="/img/IMG_3959-scaled-1-800.webp" />
                <img
                  src="/img/IMG_3959-scaled-1.jpg"
                  alt="Preparación de salmón con hierbas"
                  width={1707}
                  height={2560}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[3/4] w-full object-cover"
                />
              </picture>
              <figcaption className="mt-3 text-[11px] uppercase tracking-[0.14em] text-bark">Trabajo en equipo</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 py-20 lg:px-8 lg:py-24">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Territorio de referencia</p>
        <h2 className="mt-5 max-w-[15ch] font-display text-[clamp(2.4rem,4vw,3.6rem)] font-normal leading-[0.98] tracking-[-0.04em] text-ink">
          El sur como contexto.
        </h2>
        <p className="mt-8 flex flex-wrap gap-x-8 gap-y-3 font-display text-[clamp(1.5rem,3vw,2.4rem)] leading-tight tracking-[-0.035em] text-ink">
          <span>Araucanía</span><span>Los Ríos</span><span>Los Lagos</span><span>Aysén</span><span>Magallanes</span>
        </p>
      </section>

      <section className="bg-linen">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-8 px-5 py-16 md:flex-row md:items-end lg:px-8">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Explora el prototipo</p>
            <h2 className="mt-4 max-w-[14ch] font-display text-[clamp(2.2rem,4vw,3.4rem)] font-normal leading-[0.98] tracking-[-0.04em] text-ink">
              ¿Quieres probar la demo?
            </h2>
          </div>
          <Link to="/postular" className="inline-flex h-12 items-center border border-ink px-6 text-[14px] font-medium text-ink transition hover:bg-ink hover:text-bone">
            Probar con datos ficticios <span aria-hidden>→</span>
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
