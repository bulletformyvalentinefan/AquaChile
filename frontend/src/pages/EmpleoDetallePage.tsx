import { Link, useParams } from 'react-router-dom';
import { apiEmpleos } from '../api/s1';
import { PublicLayout } from '../components/PublicLayout';
import { Alert, Empty } from '../components/ui';
import { useCarga } from '../lib/useCarga';

export function EmpleoDetallePage() {
  const { id = '' } = useParams();
  const { datos: r, cargando, error } = useCarga(() => apiEmpleos.obtener(id), [id]);

  if (cargando) return <PublicLayout><div className="mx-auto max-w-[900px] px-5 py-24"><Empty>Cargando…</Empty></div></PublicLayout>;
  if (error || !r) return <PublicLayout><div className="mx-auto max-w-[900px] px-5 py-24"><Alert look="public" tone="err">La vacante no está disponible.</Alert></div></PublicLayout>;

  return (
    <PublicLayout>
      <section className="mx-auto max-w-[900px] px-5 py-16 lg:py-24">
        <Link to="/empleos" className="text-[13px] underline">← Volver a oportunidades</Link>
        <p className="mt-8 text-[11px] uppercase tracking-[0.18em] text-bark">{r.familia} · {r.plantaNombre ?? 'AquaChile'}</p>
        <h1 className="mt-3 font-display text-[clamp(2.6rem,5vw,4.2rem)] leading-[0.98] tracking-[-0.04em]">{r.titulo}</h1>
        <p className="mt-4 text-[16px] text-bark">{r.cargo} · {r.headcount} {r.headcount === 1 ? 'cupo' : 'cupos'} · Prioridad {r.prioridad}</p>
        <p className="mt-1 text-[14px] text-bark">
          {r.ubicacion || r.plantaNombre || 'AquaChile'} · {r.modalidad === 'hibrida' ? 'Híbrida' : r.modalidad === 'remota' ? 'Remota' : 'Presencial'}
          {r.sueldoRango ? ` · ${r.sueldoRango}` : ''}
        </p>
        <div className="mt-8 space-y-6 border-t border-pebble pt-6 text-[15px] leading-relaxed text-bark">
          <section>
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-ink">Descripción</h2>
            <p className="mt-2 whitespace-pre-wrap">{r.descripcion || 'Sin descripción adicional.'}</p>
          </section>
          {r.funciones && (
            <section>
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-ink">Funciones principales</h2>
              <p className="mt-2 whitespace-pre-wrap">{r.funciones}</p>
            </section>
          )}
          {r.requisitos && (
            <section>
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-ink">Requisitos</h2>
              <p className="mt-2 whitespace-pre-wrap">{r.requisitos}</p>
            </section>
          )}
          {r.beneficios && (
            <section>
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-ink">Beneficios</h2>
              <p className="mt-2 whitespace-pre-wrap">{r.beneficios}</p>
            </section>
          )}
          {r.fechaPublicacion && (
            <p className="text-[12px] text-bark">Publicada el {r.fechaPublicacion.slice(0, 10)}</p>
          )}
        </div>
        <Link to={`/postular/${r.id}`} className="mt-9 inline-flex h-12 items-center border border-ink px-6 text-[14px] font-medium transition hover:bg-ink hover:text-bone">
          Postular a esta vacante
        </Link>
        <p className="mt-6 text-[12px] text-bark">Vacante ficticia de demostración. No envíes datos personales reales.</p>
      </section>
    </PublicLayout>
  );
}
