import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { AREAS, VACANTES } from '../lib/vacantes';

const PASOS = [
  ['01', 'Postula', 'Completa tus datos, el área y el cargo que te interesa.'],
  ['02', 'Revisión', 'Reclutamiento y Selección revisa tus antecedentes.'],
  ['03', 'Entrevistas', 'Conversamos contigo y conocemos tu experiencia.'],
  ['04', 'Cierre', 'Si avanzamos, recibirás una oferta formal.'],
];

const PASTEL = { mint: 'bg-mint', blush: 'bg-blush', peach: 'bg-peach' };

// Página pública de inicio con la identidad visual de AquaChile.
export function LandingPage() {
  return (
    <PublicLayout>
      <section className="relative isolate overflow-hidden bg-brand-blue">
        <img
          src="/img/aquachile-hero.jpg"
          alt="Lago y montañas del sur de Chile"
          width={1440}
          height={750}
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#172630]/95 via-[#243946]/85 to-[#425563]/35" />
        <div className="relative mx-auto max-w-[1200px] px-5 py-20 lg:px-8 lg:py-32">
          <p className="text-[12px] font-bold uppercase tracking-[0.22em] text-brand">Trabaja en AquaChile</p>
          <h1 className="mt-6 max-w-[12ch] font-display text-[clamp(3.2rem,7vw,5.8rem)] font-bold leading-[0.94] tracking-[-0.03em] text-white">
            Trabaja donde nace el sur.
          </h1>
          <p className="mt-7 max-w-[38rem] text-[19px] leading-[1.5] text-white/85">
            Somos una empresa nacida en el sur de Chile. Más de 5.000 personas construyen cada día una producción responsable, cercana a las comunidades y con foco en la innovación.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link
              to="/postular"
              className="inline-flex h-12 items-center rounded-full bg-brand-cta px-6 text-[14px] font-bold text-white transition hover:bg-brand-hover"
            >
              Postular ahora <span className="ml-2" aria-hidden>→</span>
            </Link>
            <a
              href="#vacantes"
              className="inline-flex h-12 items-center rounded-full border border-white/60 px-6 text-[14px] font-bold text-white transition hover:bg-white/10"
            >
              Ver vacantes
            </a>
          </div>
          <dl className="mt-14 grid max-w-[38rem] grid-cols-3 gap-5 border-t border-white/20 pt-6">
            {[
              ['+5.000', 'Colaboradores'],
              ['5', 'Regiones'],
              ['9', 'Áreas de trabajo'],
            ].map(([valor, label]) => (
              <div key={label}>
                <dt className="text-[12px] text-white/65">{label}</dt>
                <dd className="mt-1 font-display text-[30px] font-bold leading-none tracking-[-0.02em] text-brand">{valor}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="empresa" className="bg-brand-light">
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 py-20 lg:grid-cols-[0.95fr_1.05fr] lg:px-8 lg:py-28">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-brand">La empresa</p>
            <h2 className="mt-5 max-w-[12ch] font-display text-[clamp(2.4rem,4vw,3.6rem)] font-bold leading-[0.98] tracking-[-0.025em] text-brand-blue">
              Nacimos en el sur y crecemos con su gente.
            </h2>
            <p className="mt-6 max-w-[42rem] text-[20px] leading-[1.45] text-brand-blue">
              Somos una empresa productora de salmones nacida en el sur de Chile. Trabajamos con un modelo integrado, desde la genética y el agua dulce hasta el proceso y el cuidado del producto.
            </p>
            <p className="mt-5 max-w-[42rem] text-[15px] leading-[1.65] text-brand-blue2">
              Nos caracteriza el espíritu emprendedor, la sencillez y la austeridad. Ponemos alma y pasión en lo que hacemos, cuidando la seguridad, el entorno y las comunidades donde estamos presentes.
            </p>
            <p className="mt-5 text-[15px] leading-[1.65] text-brand-blue2">
              Nuestras operaciones están en la Araucanía, Los Ríos, Los Lagos, Aysén y Magallanes.
            </p>
          </div>
          <figure>
            <img
              src="/img/aquachile-empresa.jpg"
              alt="Personas trabajando en AquaChile"
              width={2560}
              height={1190}
              loading="lazy"
              decoding="async"
              className="aspect-[4/3] w-full rounded-2xl object-cover shadow-[0_20px_60px_rgba(66,85,99,0.18)]"
            />
          </figure>
        </div>
      </section>

      <section id="areas" className="mx-auto max-w-[1200px] px-5 py-20 lg:px-8 lg:py-28">
        <div className="grid gap-6 md:grid-cols-[1fr_0.7fr] md:items-end">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-brand">Dónde puedes crecer</p>
            <h2 className="mt-5 max-w-[12ch] font-display text-[clamp(2.4rem,4vw,3.6rem)] font-bold leading-[0.98] tracking-[-0.025em] text-brand-blue">
              Nueve áreas. Un mismo propósito.
            </h2>
          </div>
          <p className="max-w-[25rem] text-[15px] leading-[1.6] text-brand-blue2 md:justify-self-end">
            Desde la operación en terreno hasta las personas que hacen posible el trabajo. Encuentra el área donde quieres empezar.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {AREAS.map((area) => (
            <article key={area.nombre} className="rounded-2xl border border-[#dde3e8] bg-white p-6 transition hover:border-brand hover:shadow-[0_12px_32px_rgba(66,85,99,0.12)]">
              <span className={`inline-flex h-11 w-11 items-center justify-center rounded-full ${PASTEL[area.pastel]}`}>
                <span className="material-symbols-rounded text-[21px] text-brand" aria-hidden>{area.icono}</span>
              </span>
              <h3 className="mt-5 text-[20px] font-bold leading-tight text-brand-blue">{area.nombre}</h3>
              <p className="mt-2 text-[14px] leading-[1.6] text-brand-blue2">{area.descripcion}</p>
              <a
                href={`https://trabajos.aquachile.com/search/?createNewAlert=false&q=${encodeURIComponent(area.nombre)}`}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-block text-[14px] font-bold text-brand transition hover:text-brand-hover"
              >
                Ver ofertas del área ↗
              </a>
            </article>
          ))}
        </div>
      </section>

      <section id="vacantes" className="bg-brand-light">
        <div className="mx-auto max-w-[1200px] px-5 py-20 lg:px-8 lg:py-28">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-brand">Oportunidades</p>
              <h2 className="mt-5 font-display text-[clamp(2.4rem,4vw,3.6rem)] font-bold leading-[0.98] tracking-[-0.025em] text-brand-blue">
                Vacantes vigentes.
              </h2>
            </div>
            <a
              href="https://trabajos.aquachile.com/search/?createNewAlert=false&q="
              target="_blank"
              rel="noreferrer"
              className="text-[14px] font-bold text-brand-blue underline decoration-[#dde3e8] underline-offset-4 transition hover:text-brand"
            >
              Ver todas las ofertas ↗
            </a>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {VACANTES.map((v) => (
              <article key={v.id} className="rounded-2xl border border-[#dde3e8] bg-white p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-[20px] font-bold leading-tight text-brand-blue">{v.cargo}</h3>
                    <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.14em] text-brand">{v.area} · {v.ubicacion}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-brand-soft px-3 py-1 text-[11px] font-bold text-brand-blue">{v.jornada}</span>
                </div>
                <p className="mt-4 max-w-[30rem] text-[14px] leading-[1.6] text-brand-blue2">{v.descripcion}</p>
                <div className="mt-5 flex flex-wrap items-center gap-4">
                  <Link
                    to={`/postular?cargo=${encodeURIComponent(v.cargo)}`}
                    className="inline-flex h-10 items-center rounded-full bg-brand-cta px-4 text-[13px] font-bold text-white transition hover:bg-brand-hover"
                  >
                    Postular aquí
                  </Link>
                  <a href={v.jobUrl} target="_blank" rel="noreferrer" className="text-[13px] font-bold text-brand-blue underline decoration-[#dde3e8] underline-offset-4 transition hover:text-brand">
                    Ver oferta ↗
                  </a>
                </div>
              </article>
            ))}
          </div>
          <p className="mt-8 max-w-[42rem] text-[12px] leading-[1.6] text-brand-blue2">
            Ofertas publicadas en el portal de empleo de AquaChile. Si no encuentras tu cargo, puedes dejar una postulación espontánea.
          </p>
        </div>
      </section>

      <section id="proceso" className="bg-brand-blue">
        <div className="mx-auto max-w-[1200px] px-5 py-20 lg:px-8 lg:py-28">
          <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-brand">Cómo postular</p>
          <h2 className="mt-5 max-w-[14ch] font-display text-[clamp(2.4rem,4vw,3.6rem)] font-bold leading-[0.98] tracking-[-0.025em] text-white">
            Un proceso claro, de principio a fin.
          </h2>
          <div className="mt-12 grid gap-8 md:grid-cols-4">
            {PASOS.map(([numero, titulo, texto]) => (
              <article key={numero} className="border-t border-white/20 pt-5">
                <span className="font-display text-[34px] font-bold leading-none text-brand">{numero}</span>
                <h3 className="mt-5 text-[17px] font-bold text-white">{titulo}</h3>
                <p className="mt-2 text-[14px] leading-[1.6] text-white/70">{texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section>
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 py-20 lg:grid-cols-[0.9fr_1.1fr] lg:px-8 lg:py-28">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-brand">Lo que hacemos</p>
            <h2 className="mt-5 max-w-[12ch] font-display text-[clamp(2.4rem,4vw,3.6rem)] font-bold leading-[0.98] tracking-[-0.025em] text-brand-blue">
              Cuidamos cada etapa.
            </h2>
            <p className="mt-6 max-w-[30rem] text-[15px] leading-[1.65] text-brand-blue2">
              Nuestro trabajo ocurre entre el agua, las plantas y las personas. Desde la genética y el agua dulce hasta el proceso y el cuidado del producto, cada etapa se hace en el sur de Chile.
            </p>
            <p className="mt-4 max-w-[30rem] text-[15px] leading-[1.65] text-brand-blue2">
              La innovación, la seguridad y el bienestar animal son parte del mismo oficio: hacer las cosas bien.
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
                  className="aspect-[3/4] w-full rounded-2xl object-cover"
                />
              </picture>
              <figcaption className="mt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-brand">Oficio y cuidado</figcaption>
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
                  className="aspect-[3/4] w-full rounded-2xl object-cover"
                />
              </picture>
              <figcaption className="mt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-brand">Trabajo en equipo</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section className="bg-brand-blue">
        <div className="mx-auto max-w-[1200px] px-5 py-20 lg:px-8 lg:py-24">
          <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-brand">Dónde estamos</p>
          <h2 className="mt-5 max-w-[15ch] font-display text-[clamp(2.4rem,4vw,3.6rem)] font-bold leading-[0.98] tracking-[-0.025em] text-white">
            Un trabajo con territorio.
          </h2>
          <div className="mt-8 flex flex-wrap gap-3">
            {['Araucanía', 'Los Ríos', 'Los Lagos', 'Aysén', 'Magallanes'].map((region) => (
              <span key={region} className="rounded-full border border-white/25 px-4 py-2 text-[15px] font-bold text-white">
                {region}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-brand">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-8 px-5 py-16 md:flex-row md:items-center lg:px-8">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-white/80">Tu próximo paso</p>
            <h2 className="mt-3 max-w-[14ch] font-display text-[clamp(2.2rem,4vw,3.4rem)] font-bold leading-[0.98] tracking-[-0.025em] text-white">
              ¿Te gustaría ser parte?
            </h2>
          </div>
          <Link
            to="/postular"
            className="inline-flex h-12 items-center rounded-full bg-brand-blue px-6 text-[14px] font-bold text-white transition hover:bg-[#344653]"
          >
            Comenzar postulación <span className="ml-2" aria-hidden>→</span>
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
