import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiEmpleos } from '../api/s1';
import { BusquedaInput } from '../components/BusquedaInput';
import { PublicLayout } from '../components/PublicLayout';
import { Alert, Empty } from '../components/ui';
import { useCarga } from '../lib/useCarga';

export function EmpleosPage() {
  const [q, setQ] = useState('');
  const { datos, cargando, error, recargar } = useCarga(() => apiEmpleos.listar({ q }), [q]);

  return (
    <PublicLayout>
      <section className="mx-auto max-w-[1080px] px-5 py-16 lg:py-24">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Oportunidades</p>
        <h1 className="mt-4 font-display text-[clamp(2.8rem,6vw,4.6rem)] leading-[0.96] tracking-[-0.045em]">Trabaja donde nace el sur.</h1>
        <p className="mt-5 max-w-[42rem] text-[17px] leading-relaxed text-bark">Estas vacantes son ficticias y forman parte de una demostración. No envíes datos personales reales.</p>
        <div className="mt-8 max-w-md">
          <BusquedaInput aria-label="Buscar vacante" placeholder="Buscar por cargo o título" value={q} onBuscar={setQ} look="public" />
        </div>
        {error && <div className="mt-6"><Alert look="public" tone="err">{error} <button className="underline" onClick={() => void recargar()}>Reintentar</button></Alert></div>}
        {!error && <div className="mt-10 grid gap-4 md:grid-cols-2">
          {cargando ? <Empty>Cargando…</Empty> : !datos?.length ? <Empty>No hay vacantes publicadas.</Empty> : datos.map((r) => (
            <article key={r.id} className="border border-line bg-paper p-6">
              <p className="text-[11px] uppercase tracking-[0.16em] text-bark">{r.familia} · {r.plantaNombre ?? 'AquaChile'}</p>
              <h2 className="mt-2 font-display text-[26px] leading-tight">{r.titulo}</h2>
              <p className="mt-2 text-[14px] text-bark">{r.cargo} · {r.headcount} {r.headcount === 1 ? 'cupo' : 'cupos'}</p>
              <p className="mt-3 line-clamp-3 text-[13px] text-bark">{r.descripcion}</p>
              <Link to={`/empleos/${r.id}`} className="mt-5 inline-flex h-10 items-center border border-ink px-4 text-[13px] font-medium transition hover:bg-ink hover:text-bone">Ver detalle</Link>
            </article>
          ))}
        </div>}
      </section>
    </PublicLayout>
  );
}
