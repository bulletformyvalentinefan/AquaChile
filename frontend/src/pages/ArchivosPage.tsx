// Archivos: navegación analista/mes/candidato (ERS RF-SEG-02, DEV-06). Los
// documentos vienen del almacenamiento privado vía la API y se descargan con
// autorización por petición. La integración con SharePoint sigue pendiente.
import { useState } from 'react';
import { DetalleDrawer } from '../components/DetalleDrawer';
import { EstadoCarga } from '../components/EstadoCarga';
import { Alert, Button, Card, Chip, Empty } from '../components/ui';
import { textoError } from '../lib/acciones';
import { guardarArchivo } from '../lib/descargas';
import { mesLegible } from '../lib/logic';
import { useCarga } from '../lib/useCarga';
import { useAcciones, useStore } from '../lib/useStore';
import type { Documento, Solicitud } from '../lib/types';

export function ArchivosPage() {
  const { api, state } = useStore();
  const acciones = useAcciones();
  const [path, setPath] = useState<string[]>([]);
  const [candidato, setCandidato] = useState<Solicitud | null>(null);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const grupos: Record<string, Record<string, Solicitud[]>> = {};
  state.solicitudes.forEach((d) => {
    const analista = d.analista || 'Sin analista';
    const mes = mesLegible(d.mes) || 'Sin fecha';
    grupos[analista] = grupos[analista] ?? {};
    grupos[analista][mes] = grupos[analista][mes] ?? [];
    grupos[analista][mes].push(d);
  });

  const { datos, error: errorDocs, cargando: cargandoDocs } = useCarga(candidato?.id ?? null, () =>
    acciones.leer(() => api.listarDocumentos(candidato!.id)),
  );
  const documentos: Documento[] = datos ?? [];

  let titulo = 'Analistas';
  let folders: { n: string; t: string; solicitud?: Solicitud }[] = [];
  if (path.length === 0) {
    folders = Object.keys(grupos).map((a) => ({ n: a, t: 'analista' }));
  } else if (path.length === 1) {
    folders = Object.keys(grupos[path[0]] ?? {}).map((m) => ({ n: m, t: 'mes' }));
    titulo = `${path[0]} — meses`;
  } else {
    folders = (grupos[path[0]]?.[path[1]] ?? []).map((d) => ({ n: `${d.nombre} - ${d.cargo}`, t: 'candidato', solicitud: d }));
    titulo = `${path[0]} / ${path[1]} — postulantes`;
  }

  function abrir(folder: (typeof folders)[number]) {
    setError('');
    if (folder.solicitud) {
      setCandidato(folder.solicitud);
      return;
    }
    setPath([...path, folder.n]);
    setCandidato(null);
  }

  async function descargar(documento: Documento) {
    try {
      guardarArchivo(await acciones.leer(() => api.descargarDocumento(documento.id)), documento.nombre);
    } catch (err) {
      setError(`No se pudo descargar ${documento.nombre}: ${textoError(err)}`);
    }
  }

  const crumbs = ['Reclutamiento', ...path];

  return (
    <div>
      <div className="flex gap-0.5 items-center text-[13px] mb-4 flex-wrap">
        {crumbs.map((c, i) => (
          <span key={i} className="flex items-center gap-0.5">
            {i > 0 && <span className="text-muted2">›</span>}
            <button className="rounded-full px-2.5 py-1.5 hover:bg-surface font-medium" onClick={() => { setPath(path.slice(0, i)); setCandidato(null); }}>{c}</button>
          </span>
        ))}
        <Chip className="ml-auto">Repositorio interno · SharePoint pendiente</Chip>
      </div>

      {error && <Alert tone="err">{error}</Alert>}
      {errorDocs && <Alert tone="err">No se pudieron listar los documentos: {errorDocs}</Alert>}

      <EstadoCarga>
        <div className="grid gap-7 items-start" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.25fr)' }}>
          <Card>
            <h3 className="text-base font-semibold">{titulo}</h3>
            <div className="mt-2.5">
              {folders.length === 0 && <Empty>Vacía.</Empty>}
              {folders.map((f) => (
                <button
                  key={f.solicitud?.id ?? f.n}
                  onClick={() => abrir(f)}
                  className={`w-full text-left flex gap-3 items-center bg-paper border rounded-xl px-4 py-3.5 mb-2.5 hover:bg-surface ${candidato && f.solicitud?.id === candidato.id ? 'border-ink' : 'border-line'}`}
                >
                  <span className="material-symbols-rounded">{f.solicitud ? 'person' : 'folder'}</span>
                  <b>{f.n}</b>
                  <span className="ml-auto text-muted text-xs">{f.t}</span>
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <div className="flex justify-between items-center gap-2">
              <h3 className="text-base font-semibold">{candidato ? `${candidato.nombre} - ${candidato.cargo}` : 'Archivos'}</h3>
              {candidato && <Button variant="ghost" sm onClick={() => setOpenId(candidato.id)}>Abrir detalle</Button>}
            </div>
            <div className="mt-2.5">
              {!candidato && <Empty>Selecciona un postulante para ver sus documentos.</Empty>}
              {candidato && cargandoDocs && <p className="text-muted text-sm" role="status">Cargando documentos…</p>}
              {candidato && !cargandoDocs && documentos.length === 0 && <Empty>Sin documentos registrados.</Empty>}
              {documentos.map((a) => (
                <div key={a.id} className="w-full flex gap-3 items-center bg-paper border border-line rounded-xl px-4 py-3.5 mb-2.5">
                  <span className="material-symbols-rounded text-xl">{a.tipo === 'cv' ? 'picture_as_pdf' : 'description'}</span>
                  <span className="flex-1 min-w-0">
                    <b className="break-all">{a.nombre}</b>
                    <br />
                    <span className="text-xs text-muted">{a.tipo === 'cv' ? 'CV del postulante' : a.tipo === 'descriptor' ? 'Descriptor del cargo' : a.tipo}</span>
                  </span>
                  <Button variant="ghost" sm onClick={() => void descargar(a)}>Descargar</Button>
                </div>
              ))}
              {candidato && (
                <div className="mt-3 bg-surface border border-line rounded-xl p-4 flex gap-1.5 flex-wrap">
                  <Chip solid>{candidato.estado}</Chip>
                  {candidato.categoria && <Chip>{candidato.categoria}</Chip>}
                </div>
              )}
            </div>
          </Card>
        </div>
      </EstadoCarga>

      {openId !== null && <DetalleDrawer id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
