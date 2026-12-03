// Listado de candidatos con búsqueda (RF02, RF03).
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiCandidatos } from '../api/candidatos';
import { mensajeError } from '../api/cliente';
import { Modal } from '../components/Modal';
import { Alert, Avatar, Button, Card, Empty, LinkButton, PageHeader } from '../components/ui';
import { BusquedaInput } from '../components/BusquedaInput';
import { puede, useSesion } from '../context/SesionContext';
import { useCarga } from '../lib/useCarga';
import { useMediaQuery } from '../lib/useMediaQuery';
import type { Candidato } from '../lib/types';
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
  const [porEliminar, setPorEliminar] = useState<Candidato | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  // Borrado definitivo del candidato y todos sus procesos.
  async function eliminar(candidato: Candidato) {
    setEliminando(true);
    setErrorAccion(null);
    try {
      await apiCandidatos.eliminar(candidato.id);
      setPorEliminar(null);
      if (candidatos?.length === 1 && offset > 0) {
        const p = new URLSearchParams(params);
        p.set('offset', String(Math.max(0, offset - TAMANO_PAGINA)));
        setParams(p);
      } else {
        await recargar();
      }
    } catch (err) {
      setErrorAccion(mensajeError(err));
    } finally {
      setEliminando(false);
    }
  }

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
        subtitle="Personas registradas en el proceso."
        actions={
          puede(rol, 'crearCandidato') && <Button onClick={() => navigate('/candidatos/nuevo')}>Registrar candidato</Button>
        }
      />

      <Card className="mb-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium tracking-[-0.01em] text-ink">Buscar candidato</span>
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
          <Button sm variant="ghost" onClick={() => void recargar()}>
            Reintentar
          </Button>
        </Alert>
      )}
      {errorAccion && <Alert tone="err">{errorAccion}</Alert>}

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
                    <LinkButton to={`/candidatos/${c.id}`} className="max-w-full !whitespace-normal text-left">{c.nombre}</LinkButton>
                    <p className="mt-0.5 text-[12px] text-muted">{c.cargo} · {c.familia}</p>
                    <p className="break-all text-[12px] text-muted">{c.correo}</p>
                    <p className="text-[12px] text-muted">{c.telefono}</p>
                  </div>
                </div>
                {(puede(rol, 'editarCandidato') || puede(rol, 'eliminarCandidato')) && (
                  <div className="mt-3 flex justify-end gap-3 border-t border-line pt-3 text-[12px]">
                    {puede(rol, 'editarCandidato') && <LinkButton to={`/candidatos/${c.id}/editar`}>Editar</LinkButton>}
                    {puede(rol, 'eliminarCandidato') && (
                      <Button sm variant="danger" disabled={eliminando} onClick={() => setPorEliminar(c)}>Eliminar</Button>
                    )}
                  </div>
                )}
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
                  {(puede(rol, 'editarCandidato') || puede(rol, 'eliminarCandidato')) && <th className="px-4 py-3 font-medium text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {candidatos.map((c) => (
                  <tr key={c.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-3">
                        <Avatar name={c.nombre} size={30} />
                        <LinkButton to={`/candidatos/${c.id}`} className="max-w-full !whitespace-normal text-left">{c.nombre}</LinkButton>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted">{c.correo}</td>
                    <td className="px-4 py-3 tabular-nums text-muted whitespace-nowrap">{c.telefono}</td>
                    <td className="px-4 py-3">{c.cargo}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{c.familia}</td>
                    {(puede(rol, 'editarCandidato') || puede(rol, 'eliminarCandidato')) && (
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-3">
                          {puede(rol, 'editarCandidato') && (
                            <LinkButton to={`/candidatos/${c.id}/editar`}>Editar</LinkButton>
                          )}
                          {puede(rol, 'eliminarCandidato') && (
                            <Button sm variant="danger" disabled={eliminando} onClick={() => setPorEliminar(c)}>Eliminar</Button>
                          )}
                        </div>
                      </td>
                    )}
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

      {porEliminar && (
        <Modal titulo={`Eliminar a ${porEliminar.nombre}`} cerrar={() => setPorEliminar(null)}>
          <p className="text-[13px] leading-relaxed text-muted">
            Se eliminarán la ficha, sus postulaciones, solicitudes, evaluaciones, documentos y
            comunicaciones asociadas. Esta acción no se puede deshacer.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button sm variant="ghost" onClick={() => setPorEliminar(null)}>Cancelar</Button>
            <Button
              sm
              variant="danger"
              disabled={eliminando}
              onClick={() => void eliminar(porEliminar)}
            >
              {eliminando ? 'Eliminando…' : 'Eliminar definitivamente'}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
