// Listado de candidatos con búsqueda (RF02, RF03).
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiCandidatos } from '../api/candidatos';
import { Alert, Button, Card, Empty, PageHeader } from '../components/ui';
import { BusquedaInput } from '../components/BusquedaInput';
import { puede, useSesion } from '../context/SesionContext';
import { useCarga } from '../lib/useCarga';
import { Paginacion, offsetValido, TAMANO_PAGINA } from '../components/Paginacion';

export function CandidatosPage() {
  const navigate = useNavigate();
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';

  const offset = offsetValido(params.get('offset'));
  const { datos: candidatos, cargando, error, recargar } = useCarga(() => apiCandidatos.listar(q, { limit: TAMANO_PAGINA, offset }), [q, offset]);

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
          puede(rol, 'crearCandidato') && <Button onClick={() => navigate('/candidatos/nuevo')}>Registrar candidato</Button>
        }
      />

      <Card className="mb-4">
        <BusquedaInput
          aria-label="Buscar candidato"
          placeholder="Buscar por nombre o correo"
          value={q}
          onBuscar={buscar}
        />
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
        <Card className="p-0 overflow-x-auto">
          {cargando ? (
            <Empty>Cargando…</Empty>
          ) : !candidatos?.length ? (
            <Empty>{q ? 'No hay candidatos que coincidan con la búsqueda.' : 'Aún no hay candidatos registrados.'}</Empty>
          ) : (
            <table className="w-full text-[13px]">
              <thead className="text-left text-xs text-muted uppercase tracking-wide">
                <tr className="border-b border-line">
                  <th className="px-4 py-3 font-medium">Nombre</th>
                  <th className="px-4 py-3 font-medium">Correo</th>
                  <th className="px-4 py-3 font-medium">Teléfono</th>
                  <th className="px-4 py-3 font-medium">Cargo</th>
                  <th className="px-4 py-3 font-medium">Familia</th>
                  <th className="px-4 py-3 font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {candidatos.map((c) => (
                  <tr key={c.id} className="border-b border-line last:border-0 hover:bg-surface">
                    <td className="px-4 py-3 font-medium whitespace-nowrap">{c.nombre}</td>
                    <td className="px-4 py-3">{c.correo}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{c.telefono}</td>
                    <td className="px-4 py-3">{c.cargo}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{c.familia}</td>
                    <td className="px-4 py-3">
                      {puede(rol, 'editarCandidato') ? (
                        <Link to={`/candidatos/${c.id}`} className="underline">
                          Editar
                        </Link>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
      <Paginacion offset={offset} cantidad={candidatos?.length ?? 0} cargando={cargando || Boolean(error)} cambiar={(nuevo) => {
        const p = new URLSearchParams(params);
        p.set('offset', String(nuevo));
        setParams(p);
      }} />
    </>
  );
}
