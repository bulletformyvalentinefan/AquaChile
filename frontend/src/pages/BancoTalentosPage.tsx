// Banco de talentos: candidatos con etiquetas reutilizables para otras vacantes.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiCandidatos } from '../api/candidatos';
import { Alert, Card, Chip, Empty, Input, PageHeader } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { useCarga } from '../lib/useCarga';

export function BancoTalentosPage() {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const permitido = puede(rol, 'verCandidatos');
  const [tag, setTag] = useState('');
  const [texto, setTexto] = useState('');
  const { datos, cargando, error, recargar } = useCarga(
    () => (permitido ? apiCandidatos.listar(texto, { tag: tag || undefined, limit: 60 }) : Promise.resolve([])),
    [texto, tag, permitido],
  );

  if (!permitido) return <Alert tone="err">No tienes permisos para ver el banco de talentos.</Alert>;

  const etiquetas = [...new Set((datos ?? []).flatMap((c) => c.tags))].sort();

  return (
    <>
      <PageHeader title="Banco De Talentos" subtitle="Candidatos etiquetados para futuras vacantes." />
      <Card className="mb-4">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-ink">Buscar</span>
            <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nombre o correo" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-ink">Tag</span>
            <select
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              className="h-10 rounded-[10px] border border-line bg-paper px-3 text-[13px]"
            >
              <option value="">Todos los tags</option>
              {etiquetas.map((e) => <option key={e}>{e}</option>)}
            </select>
          </label>
        </div>
      </Card>

      {error && (
        <Alert tone="err">
          {error} <button className="underline" onClick={() => void recargar()}>Reintentar</button>
        </Alert>
      )}
      {cargando && <Empty>Cargando…</Empty>}
      {!cargando && !error && !datos?.length && <Empty>No hay candidatos con esos filtros.</Empty>}

      <div className="grid gap-3 lg:grid-cols-2">
        {datos?.map((c) => (
          <Card key={c.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Link to={`/candidatos/${c.id}`} className="font-medium text-ink hover:underline">{c.nombre}</Link>
                <p className="mt-1 text-[12px] text-muted">{c.cargo} · {c.familia}</p>
                <p className="text-[12px] text-muted">{c.correo}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                {c.tags.length ? c.tags.map((t) => <Chip key={t}>{t}</Chip>) : <span className="text-[11px] text-muted">Sin tags</span>}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
