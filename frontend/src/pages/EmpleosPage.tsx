import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiEmpleos } from '../api/s1';
import { BusquedaInput } from '../components/BusquedaInput';
import { PublicLayout } from '../components/PublicLayout';
import { Alert, Empty, capitalizar } from '../components/ui';
import { FAMILIAS_CARGO } from '../lib/catalogos';
import { useCarga } from '../lib/useCarga';

export function EmpleosPage() {
  const [q, setQ] = useState('');
  const [familia, setFamilia] = useState('');
  const { datos, cargando, error, recargar } = useCarga(() => apiEmpleos.listar({ q, familia }), [q, familia]);

  return (
    <PublicLayout>
      <section className="mx-auto max-w-[1080px] px-5 py-16 lg:py-24">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Oportunidades</p>
        <h1 className="mt-4 font-display text-[clamp(2.8rem,6vw,4.6rem)] leading-[0.96] tracking-[-0.045em]">Trabaja donde nace el sur.</h1>
        <p className="mt-5 max-w-[42rem] text-[17px] leading-relaxed text-bark">Estas vacantes son ficticias y forman parte de una demostración. No envíes datos personales reales.</p>
        <div className="mt-8 flex max-w-md flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <BusquedaInput aria-label="Buscar vacante" placeholder="Buscar por cargo o título" value={q} onBuscar={setQ} look="public" />
          </div>
          <label className="text-[12px] font-medium text-bark">
            Categoría
            <select
              aria-label="Filtrar por categoría"
              className="mt-1 h-11 w-full border border-line bg-paper px-3 text-[14px] text-ink sm:w-52"
              value={familia}
              onChange={(e) => setFamilia(e.target.value)}
            >
              <option value="">Todas las categorías</option>
              {FAMILIAS_CARGO.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </label>
        </div>
        {error && <div className="mt-6"><Alert look="public" tone="err">{error} <button className="underline" onClick={() => void recargar()}>Reintentar</button></Alert></div>}
        {!error && <div className="mt-10 grid gap-4 md:grid-cols-2">
          {cargando ? <Empty>Cargando…</Empty> : !datos?.length ? <Empty>No hay vacantes publicadas.</Empty> : datos.map((r) => (
            <article key={r.id} className="border border-line bg-paper p-6">
              <p className="text-[11px] uppercase tracking-[0.16em] text-bark">{r.familia} · {r.plantaNombre ?? 'AquaChile'}</p>
              <h2 className="mt-2 font-display text-[26px] leading-tight">{r.titulo}</h2>
              <p className="mt-2 text-[14px] text-bark">{r.cargo} · {r.headcount} {r.headcount === 1 ? 'cupo' : 'cupos'}</p>
              <p className="mt-1 text-[13px] text-bark">
                {r.ubicacion || r.plantaNombre || 'AquaChile'} · {capitalizar(r.modalidad)}
                {r.sueldoRango ? ` · ${r.sueldoRango}` : ''}
              </p>
              <p className="mt-3 line-clamp-3 text-[13px] text-bark">{r.descripcion}</p>
              <Link to={`/empleos/${r.id}`} className="mt-5 inline-flex h-10 items-center border border-ink px-4 text-[13px] font-medium transition hover:bg-ink hover:text-bone">Ver detalle</Link>
            </article>
          ))}
        </div>}
      </section>
    </PublicLayout>
  );
}
