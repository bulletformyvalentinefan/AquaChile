import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { VACANTES } from '../lib/vacantes';

const PILARES = [
  {
    titulo: 'Producción responsable',
    texto: 'Cuidamos el agua, el entorno y las comunidades donde cultivamos. La calidad empieza por hacer las cosas bien.',
  },
  {
    titulo: 'Personas que crecen',
    texto: 'Formamos equipos diversos, con foco en la seguridad, el aprendizaje y el desarrollo de quienes trabajan con nosotros.',
  },
  {
    titulo: 'Innovación con raíces',
    texto: 'Incorporamos tecnología y mejora continua sin perder la cercanía ni el conocimiento del territorio.',
  },
];

const PASOS = [
  ['01', 'Postula', 'Completa el formulario con tus datos y el cargo que te interesa.'],
  ['02', 'Revisión', 'Nuestro equipo de Reclutamiento y Selección revisa tu postulación.'],
  ['03', 'Conversamos', 'Si avanzamos, te contactamos para conocer más de ti.'],
  ['04', 'Bienvenida', 'Si eres la persona indicada, te acompañamos en tu llegada.'],
];

export function LandingPage() {
  return (
    <PublicLayout>
      <section className="relative overflow-hidden bg-ocean text-white">
        <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-[1280px] lg:grid-cols-[1.05fr_0.95fr]">
          <div className="flex flex-col justify-center px-5 py-16 lg:px-8 lg:py-24">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-aqua">Trabaja en AquaChile</p>
            <h1 className="mt-5 max-w-3xl font-display text-[clamp(2.7rem,6vw,5.4rem)] leading-[0.95] tracking-[-0.035em] text-balance">
              Crece donde nace el futuro del sur.
            </h1>
            <p className="mt-7 max-w-xl text-base leading-relaxed text-ice/80">
              Somos una empresa nacida en el sur de Chile. Cultivamos salmón con una mirada responsable y llevamos la nobleza de nuestro territorio a las mesas del mundo.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/#vacantes" className="inline-flex h-12 items-center rounded-full bg-aqua px-6 text-sm font-semibold text-deep transition hover:bg-white">
                Ver vacantes
              </Link>
              <Link to="/postular" className="inline-flex h-12 items-center rounded-full border border-white/30 px-6 text-sm font-semibold text-white transition hover:border-white hover:bg-white/10">
                Postula ahora
              </Link>
            </div>
            <div className="mt-14 grid max-w-xl grid-cols-3 gap-4 border-t border-white/15 pt-6 text-xs text-ice/70">
              <span>Sur de Chile</span>
              <span>Producción responsable</span>
              <span>Cinco continentes</span>
            </div>
          </div>
          <div className="relative min-h-[430px] lg:min-h-full">
            <img src="/img/hero-sur.webp" alt="Paisaje del sur de Chile" className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
            <div className="absolute inset-0 bg-gradient-to-t from-deep/75 via-deep/10 to-transparent" />
            <p className="absolute bottom-7 left-7 right-7 border-l-2 border-aqua pl-4 text-sm leading-relaxed text-white/85">
              Un territorio de fiordos, canales y personas que saben hacer las cosas bien.
            </p>
          </div>
        </div>
      </section>

      <section id="nosotros" className="mx-auto max-w-[1280px] px-5 py-20 lg:px-8 lg:py-28">
        <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ocean/60">Quiénes somos</p>
            <h2 className="mt-4 font-display text-4xl leading-[1.05] tracking-[-0.03em] text-ocean md:text-5xl">
              Nacimos en el sur y crecemos con su gente.
            </h2>
            <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-ink/70">
              AquaChile elabora productos de la más alta calidad a través de una producción responsable con el medio ambiente, cercana a las comunidades vecinas y con foco en la innovación.
            </p>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink/70">
              Nos mueve el espíritu emprendedor, la sencillez y el trabajo bien hecho. Si compartes esa forma de ver las cosas, este puede ser tu lugar.
            </p>
            <Link to="/#vacantes" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-ocean underline decoration-aqua decoration-2 underline-offset-4">
              Conoce las oportunidades <span aria-hidden>→</span>
            </Link>
          </div>
          <figure className="relative">
            <img src="/img/quienes-somos.webp" alt="Personas trabajando en AquaChile" loading="lazy" className="aspect-[4/3] w-full object-cover" />
            <figcaption className="mt-3 text-xs text-ink/50">Cultivo y proceso de salmón en el sur de Chile.</figcaption>
          </figure>
        </div>
      </section>

      <section id="pilares" className="bg-ice">
        <div className="mx-auto max-w-[1280px] px-5 py-20 lg:px-8 lg:py-24">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ocean/60">Lo que nos mueve</p>
          <h2 className="mt-4 max-w-2xl font-display text-4xl leading-[1.05] tracking-[-0.03em] text-ocean md:text-5xl">
            Una forma de trabajar con propósito.
          </h2>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {PILARES.map((pilar, i) => (
              <article key={pilar.titulo} className="border-t border-ocean/15 pt-5">
                <span className="font-display text-2xl text-aqua">0{i + 1}</span>
                <h3 className="mt-4 text-lg font-semibold text-ocean">{pilar.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/65">{pilar.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="vacantes" className="mx-auto max-w-[1280px] px-5 py-20 lg:px-8 lg:py-28">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ocean/60">Oportunidades</p>
            <h2 className="mt-4 font-display text-4xl leading-[1.05] tracking-[-0.03em] text-ocean md:text-5xl">Vacantes abiertas.</h2>
          </div>
          <Link to="/postular" className="text-sm font-semibold text-ocean underline decoration-aqua decoration-2 underline-offset-4">
            Postulación espontánea
          </Link>
        </div>

        <div className="mt-12 grid gap-x-8 gap-y-10 md:grid-cols-2">
          {VACANTES.map((v) => (
            <article key={v.id} className="group border-t border-ocean/20 pt-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-semibold text-ocean">{v.cargo}</h3>
                  <p className="mt-1 text-xs uppercase tracking-[0.16em] text-ink/50">{v.familia} · {v.ubicacion}</p>
                </div>
                <span className="text-xs text-ink/50">{v.jornada}</span>
              </div>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-ink/65">{v.descripcion}</p>
              <Link
                to={`/postular?cargo=${encodeURIComponent(v.cargo)}`}
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-ocean group-hover:gap-3"
              >
                Postular a este cargo <span aria-hidden>→</span>
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section id="proceso" className="bg-ocean text-white">
        <div className="mx-auto max-w-[1280px] px-5 py-20 lg:px-8 lg:py-24">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-aqua">Cómo postular</p>
          <h2 className="mt-4 max-w-2xl font-display text-4xl leading-[1.05] tracking-[-0.03em] md:text-5xl">Un proceso claro, de principio a fin.</h2>
          <div className="mt-12 grid gap-8 md:grid-cols-4">
            {PASOS.map(([numero, titulo, texto]) => (
              <article key={numero} className="border-t border-white/20 pt-5">
                <span className="font-display text-3xl text-aqua">{numero}</span>
                <h3 className="mt-4 font-semibold">{titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ice/70">{texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1280px] gap-10 px-5 py-20 lg:grid-cols-[1fr_1fr] lg:items-center lg:px-8 lg:py-24">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ocean/60">El territorio</p>
          <h2 className="mt-4 font-display text-4xl leading-[1.05] tracking-[-0.03em] text-ocean md:text-5xl">El sur se lleva en el trabajo.</h2>
          <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-ink/70">
            Fiordos, canales, plantas y personas. Nuestro trabajo ocurre en un territorio que exige cuidado, conocimiento y trabajo en equipo.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <img src="/img/personas.webp" alt="Equipo de AquaChile en terreno" loading="lazy" className="aspect-[3/4] w-full object-cover" />
          <img src="/img/territorio.webp" alt="Paisaje del sur de Chile" loading="lazy" className="mt-10 aspect-[3/4] w-full object-cover" />
        </div>
      </section>

      <section className="bg-aqua text-deep">
        <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-6 px-5 py-14 md:flex-row md:items-center lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-deep/60">Tu próximo paso</p>
            <h2 className="mt-2 font-display text-3xl leading-tight tracking-[-0.03em] md:text-4xl">¿Te gustaría crecer con nosotros?</h2>
          </div>
          <Link to="/postular" className="inline-flex h-12 items-center rounded-full bg-deep px-7 text-sm font-semibold text-white transition hover:bg-ocean">
            Comenzar postulación
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
