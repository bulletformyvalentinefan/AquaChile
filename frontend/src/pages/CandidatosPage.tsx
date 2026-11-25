// Listado de candidatos con búsqueda (RF02, RF03).
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiCandidatos } from '../api/candidatos';
import { Alert, Avatar, Button, Card, Empty, PageHeader } from '../components/ui';
import { BusquedaInput } from '../components/BusquedaInput';
import { puede, useSesion } from '../context/SesionContext';
import { useCarga } from '../lib/useCarga';
import { useMediaQuery } from '../lib/useMediaQuery';
import { Paginacion, offsetValido, TAMANO_PAGINA } from '../components/Paginacion';

// Listado paginado de candidatos; la búsqueda y la página se guardan en la URL.
export function CandidatosPage() {
  const navigate = useNavigate();
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const esMovil = useMediaQuery('(max-width: 767px)');

  const offset = offsetValido(params.get('offset'));
  const { datos: candidatos, cargando, error, recargar } = useCarga(() => apiCandidatos.listar(q, { limit: TAMANO_PAGINA, offset }), [q, offset]);

  // Guarda el texto buscado en la URL y vuelve a la primera página.
  const buscar = (valor: string) => {
    const p = new URLSearchParams(params);
    p.delete('offset');
    if (valor) p.set('q', valor);
    else p.delete('q');
    setParams(p, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Candidatos"
        subtitle={candidatos ? `${candidatos.length} candidatos en esta página` : undefined}
        actions={
          puede(rol, 'crearCandidato') && <Button onClick={() => navigate('/candidatos/nuevo')}>Registrar Candidato</Button>
        }
      />

      <Card className="mb-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium tracking-[-0.01em] text-ink">Buscar Candidato</span>
          <BusquedaInput
            placeholder="Buscar por nombre o correo"
            value={q}
            onBuscar={buscar}
          />
        </label>
      </Card>

      {error && (
        <Alert tone="err">
          {error}{' '}
          <button className="underline" onClick={() => void recargar()}>
            Reintentar
          </button>
        </Alert>
      )}

      {!error && (
        esMovil ? (
          <div className="space-y-3">
            {cargando ? (
              <Empty>Cargando…</Empty>
            ) : !candidatos?.length ? (
              <Empty>{q ? 'No hay candidatos que coincidan con la búsqueda.' : 'Aún no hay candidatos registrados.'}</Empty>
            ) : candidatos.map((c) => (
              <Card key={c.id} className="p-4">
                <div className="flex items-start gap-3">
                  <Avatar name={c.nombre} size={34} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/candidatos/${c.id}`} className="font-medium text-ink hover:underline">{c.nombre}</Link>
                    <p className="mt-0.5 text-[12px] text-muted">{c.cargo} · {c.familia}</p>
                    <p className="break-all text-[12px] text-muted">{c.correo}</p>
                    <p className="text-[12px] text-muted">{c.telefono}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {c.tags.length ? c.tags.map((tag) => (
                        <span key={tag} className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] text-muted">{tag}</span>
                      )) : <span className="text-[11px] text-muted">Sin tags</span>}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex justify-end gap-3 border-t border-line pt-3 text-[12px]">
                  <Link to={`/candidatos/${c.id}`} className="underline">Ver ficha</Link>
                  {puede(rol, 'editarCandidato') && <Link to={`/candidatos/${c.id}/editar`} className="underline">Editar</Link>}
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="p-0 overflow-x-auto">
          {cargando ? (
            <Empty>Cargando…</Empty>
          ) : !candidatos?.length ? (
            <Empty>{q ? 'No hay candidatos que coincidan con la búsqueda.' : 'Aún no hay candidatos registrados.'}</Empty>
          ) : (
            <table className="w-full text-[13px]">
              <thead className="text-left text-[11px] font-medium text-muted">
                <tr className="border-b border-line">
                  <th className="px-4 py-3 font-medium">Nombre</th>
                  <th className="px-4 py-3 font-medium">Correo</th>
                  <th className="px-4 py-3 font-medium">Teléfono</th>
                  <th className="px-4 py-3 font-medium">Cargo</th>
                  <th className="px-4 py-3 font-medium">Familia</th>
                  <th className="px-4 py-3 font-medium">Tags</th>
                  <th className="px-4 py-3 font-medium text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {candidatos.map((c) => (
                  <tr key={c.id} className="border-b border-line last:border-0 transition hover:bg-surface">
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-3">
                        <Avatar name={c.nombre} size={30} />
                        <span className="font-medium whitespace-nowrap">{c.nombre}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted">{c.correo}</td>
                    <td className="px-4 py-3 tabular-nums text-muted whitespace-nowrap">{c.telefono}</td>
                    <td className="px-4 py-3">{c.cargo}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{c.familia}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {c.tags.length ? c.tags.map((tag) => (
                          <span key={tag} className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] text-muted">{tag}</span>
                        )) : <span className="text-muted">—</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-3">
                        <Link to={`/candidatos/${c.id}`} className="underline underline-offset-4 hover:text-muted">
                          Ver ficha
                        </Link>
                        {puede(rol, 'editarCandidato') && (
                          <Link to={`/candidatos/${c.id}/editar`} className="underline underline-offset-4 hover:text-muted">
                            Editar
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          </Card>
        )
      )}
      {/* Al cambiar de página, guarda el offset en la URL. */}
      <Paginacion offset={offset} cantidad={candidatos?.length ?? 0} cargando={cargando || Boolean(error)} cambiar={(nuevo) => {
        const p = new URLSearchParams(params);
        p.set('offset', String(nuevo));
        setParams(p);
      }} />
    </>
  );
}
