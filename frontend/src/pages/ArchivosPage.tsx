// Archivos: navegación responsable/mes/postulante con documentos reales.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiDocumentos } from '../api/documentos';
import { apiSolicitudes } from '../api/solicitudes';
import { Alert, Button, Card, Chip, Empty, PageHeader, Select, Textarea } from '../components/ui';
import { aExpedientes, type Expediente } from '../lib/expedientes';
import { TIPOS_DOCUMENTO, type Documento, type TipoDocumento } from '../lib/types';
import { useCarga } from '../lib/useCarga';

type Carpeta = { id: string; label: string; tipo: 'responsable' | 'mes' | 'postulante' };

const TIPO_ETIQUETA: Record<Carpeta['tipo'], string> = {
  responsable: 'Responsable',
  mes: 'Mes',
  postulante: 'Postulante',
};

const ARCHIVOS: Record<TipoDocumento, { label: string; desc: string; icon: string; accept: string }> = {
  cv: {
    label: 'CV del postulante',
    desc: 'Currículum en PDF',
    icon: 'picture_as_pdf',
    accept: '.pdf,application/pdf',
  },
  entrevista: {
    label: 'Entrevista',
    desc: 'Notas de la entrevista (Word)',
    icon: 'description',
    accept: '.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  informe: {
    label: 'Informe de selección',
    desc: 'Informe con escalas por cargo (Excel)',
    icon: 'table_chart',
    accept: '.xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
};

const MAX_BYTES = 5 * 1024 * 1024;

export function ArchivosPage() {
  const { solicitudId } = useParams();
  const { datos, setDatos, cargando, error, recargar } = useCarga(() => apiSolicitudes.listar({ limit: 200 }), []);
  const { datos: solicitudDirecta, error: errorDirecta, recargar: recargarDirecta } = useCarga(
    () => (solicitudId ? apiSolicitudes.obtener(solicitudId) : Promise.resolve(null)),
    [solicitudId],
  );
  const [camino, setCamino] = useState<string[]>([]);
  const [aviso, setAviso] = useState('');
  const abierta = useRef<string | null>(null);

  const todas = useMemo(() => {
    const lista = datos ?? [];
    return solicitudDirecta && !lista.some((s) => s.id === solicitudDirecta.id) ? [...lista, solicitudDirecta] : lista;
  }, [datos, solicitudDirecta]);

  const expedientes = useMemo(() => aExpedientes(todas), [todas]);

  // Abre directamente la carpeta del postulante cuando se llega desde su detalle.
  useEffect(() => {
    if (!solicitudId || abierta.current === solicitudId) return;
    const expediente = expedientes.find((e) => e.id === solicitudId);
    if (!expediente) return;
    abierta.current = solicitudId;
    setCamino([expediente.responsable, expediente.mes, expediente.id]);
  }, [solicitudId, expedientes]);

  const grupos = useMemo(() => {
    const g: Record<string, Record<string, Expediente[]>> = {};
    for (const e of expedientes) {
      g[e.responsable] = g[e.responsable] ?? {};
      g[e.responsable][e.mes] = g[e.responsable][e.mes] ?? [];
      g[e.responsable][e.mes].push(e);
    }
    return g;
  }, [expedientes]);

  const [responsable, mes, candidatoId] = camino;
  const candidatos = responsable && mes ? (grupos[responsable]?.[mes] ?? []) : [];
  const candidato = candidatoId ? (candidatos.find((e) => e.id === candidatoId) ?? null) : null;

  let titulo = 'Responsables';
  const carpetas: Carpeta[] = [];
  if (!responsable) {
    for (const r of Object.keys(grupos)) carpetas.push({ id: r, label: r, tipo: 'responsable' });
  } else if (!mes) {
    titulo = `${responsable} — meses`;
    for (const m of Object.keys(grupos[responsable] ?? {})) carpetas.push({ id: m, label: m, tipo: 'mes' });
  } else {
    titulo = candidato ? 'Postulantes' : `${responsable} / ${mes} — postulantes`;
    for (const e of candidatos) carpetas.push({ id: e.id, label: `${e.nombre} - ${e.cargo}`, tipo: 'postulante' });
  }

  const migas = [
    { label: 'Reclutamiento', hasta: [] as string[] },
    ...(responsable ? [{ label: responsable, hasta: [responsable] }] : []),
    ...(responsable && mes ? [{ label: mes, hasta: [responsable, mes] }] : []),
    ...(candidato ? [{ label: candidato.nombre, hasta: [responsable ?? '', mes ?? '', candidato.id] }] : []),
  ];

  function abrir(c: Carpeta) {
    if (c.tipo === 'responsable') setCamino([c.id]);
    else if (c.tipo === 'mes') setCamino([responsable ?? '', c.id]);
    else setCamino([responsable ?? '', mes ?? '', c.id]);
  }

  const cargandoDirecta = Boolean(solicitudId) && !solicitudDirecta && !errorDirecta;
  const errorVisible = error ?? errorDirecta;

  return (
    <div>
      <PageHeader
        title="Archivos"
        subtitle="Carpetas por responsable y mes con los documentos de cada solicitud."
      />
      {aviso && <p role="status" className="text-[13px] text-muted mb-4">{aviso}</p>}
      {errorVisible && (
        <Alert tone="err">
          {errorVisible}{' '}
          <button
            className="underline"
            onClick={() => {
              void recargar();
              if (solicitudId) void recargarDirecta();
            }}
          >
            Reintentar
          </button>
        </Alert>
      )}

      {cargando || cargandoDirecta ? (
        <Empty>Cargando…</Empty>
      ) : (
        <>
          <nav aria-label="Ruta de carpetas" className="mb-4 flex flex-wrap items-center gap-0.5 text-[13px]">
            {migas.map((m, i) => (
              <span key={i} className="flex items-center gap-0.5">
                {i > 0 && <span className="text-muted2" aria-hidden>›</span>}
                <button
                  type="button"
                  className="rounded-lg px-2.5 py-1.5 font-medium transition hover:bg-surface"
                  onClick={() => setCamino(m.hasta)}
                >
                  {m.label}
                </button>
              </span>
            ))}
          </nav>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
            <Card>
              <h3 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">{titulo}</h3>
              <div className="mt-3">
                {carpetas.length === 0 && <Empty>Sin Carpetas</Empty>}
                {carpetas.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => abrir(c)}
                    className="mb-2.5 flex w-full items-center gap-3 rounded-xl border border-line bg-paper px-4 py-3.5 text-left transition last:mb-0 hover:bg-surface"
                  >
                    <span className="material-symbols-rounded">folder</span>
                    <b>{c.label}</b>
                    <span className="ml-auto text-xs text-muted">{TIPO_ETIQUETA[c.tipo]}</span>
                  </button>
                ))}
              </div>
            </Card>

            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">{candidato ? candidato.nombre : 'Documentos'}</h3>
                {candidato && (
                  <div className="flex items-center gap-2">
                    <Chip solid={candidato.estado === 'Finalizada'}>{candidato.estado}</Chip>
                    <Link
                      to={`/asistente?solicitud=${candidato.id}`}
                      className="inline-flex h-8 items-center justify-center whitespace-nowrap rounded-[10px] border-[1.5px] border-ink bg-paper px-3 text-[12px] font-medium text-ink transition hover:bg-surface"
                    >
                      Abrir En Salmi
                    </Link>
                  </div>
                )}
              </div>

              {!candidato ? (
                <div className="mt-2.5">
                  <Empty>Selecciona un postulante para ver sus documentos.</Empty>
                </div>
              ) : (
                <div className="mt-2.5">
                  <DocumentosCandidato key={candidato.id} expediente={candidato} onAviso={setAviso} />

                  {candidato.categoria && (
                    <p className="mt-3 text-[13px] text-muted">Categoría de la evaluación: <Chip>{candidato.categoria}</Chip></p>
                  )}

                  {candidato.estado === 'Finalizada' ? (
                    <p className="mt-4 text-[13px] text-muted">La solicitud está finalizada; las notas ya no se pueden editar.</p>
                  ) : (
                    <EditorNotas
                      key={`notas-${candidato.id}`}
                      expediente={candidato}
                      onGuardado={(texto) => {
                        setDatos((prev) => prev?.map((s) => (s.id === candidato.id ? { ...s, observaciones: texto } : s)) ?? null);
                        setAviso('Notas guardadas');
                      }}
                    />
                  )}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function DocumentosCandidato({ expediente, onAviso }: { expediente: Expediente; onAviso: (texto: string) => void }) {
  const { datos, cargando, error, recargar } = useCarga(() => apiDocumentos.listar(expediente.id), [expediente.id]);
  const [modal, setModal] = useState<TipoDocumento | null>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [errorAccion, setErrorAccion] = useState('');
  const [errorModal, setErrorModal] = useState('');

  const documentos = datos ?? [];

  function abrir(tipo: TipoDocumento) {
    setModal(tipo);
    setArchivo(null);
    setErrorModal('');
  }

  function cerrar() {
    if (subiendo) return;
    setModal(null);
    setArchivo(null);
    setErrorModal('');
  }

  async function subir() {
    if (!modal || !archivo) return;
    const meta = ARCHIVOS[modal];
    if (archivo.size > MAX_BYTES) {
      setErrorModal('El archivo supera los 5 MB.');
      return;
    }
    const extensiones = meta.accept.split(',').filter((x) => x.startsWith('.')).map((x) => x.toLowerCase());
    const ext = archivo.name.toLowerCase().match(/\.[^.]+$/)?.[0] ?? '';
    if (!extensiones.includes(ext)) {
      setErrorModal(`Formato no permitido. Usa ${extensiones.join(', ')}`);
      return;
    }

    setSubiendo(true);
    setErrorModal('');
    try {
      await apiDocumentos.subir(expediente.id, modal, archivo);
      onAviso(`${archivo.name} cargado en la carpeta`);
      await recargar();
      setModal(null);
      setArchivo(null);
    } catch (e) {
      setErrorModal(mensajeError(e));
    } finally {
      setSubiendo(false);
    }
  }

  async function descargar(documento: Documento) {
    setErrorAccion('');
    try {
      await apiDocumentos.descargar(documento);
    } catch (e) {
      setErrorAccion(mensajeError(e));
    }
  }

  if (cargando) return <Empty>Cargando archivos…</Empty>;

  return (
    <div>
      {error && <Alert tone="err">{error}</Alert>}
      {errorAccion && <Alert tone="err">{errorAccion}</Alert>}

      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[12px] font-medium text-muted">Archivos De La Carpeta</p>
        <Button sm onClick={() => abrir('cv')}>Subir Archivo</Button>
      </div>

      {TIPOS_DOCUMENTO.map((tipo) => {
        const meta = ARCHIVOS[tipo];
        const documento = documentos.find((d) => d.tipo === tipo);
        return (
          <div
            key={tipo}
            className="w-full flex gap-3 items-center bg-paper border border-line rounded-xl px-4 py-3.5 mb-2.5"
          >
            <span className="material-symbols-rounded text-xl">{meta.icon}</span>
            <span className="flex-1 min-w-0">
              <b className="block truncate">{documento?.nombreOriginal ?? meta.label}</b>
              <span className="text-xs text-muted">
                {documento ? (documento.url ? 'Enlace externo' : `${(documento.bytes / 1024).toFixed(1)} KB`) : meta.desc}
              </span>
            </span>
            {documento && (
              <Button sm variant="ghost" onClick={() => void descargar(documento)}>Descargar</Button>
            )}
            <Button sm variant="ghost" onClick={() => abrir(tipo)}>
              {documento ? 'Reemplazar' : 'Subir'}
            </Button>
          </div>
        );
      })}

      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
          onMouseDown={(e) => { if (e.target === e.currentTarget) cerrar(); }}
        >
          <div role="dialog" aria-modal="true" aria-label="Subir Archivo" className="w-full max-w-md rounded-2xl border border-line bg-paper p-5 shadow-xl">
            <h3 className="text-base font-semibold">Subir Archivo</h3>
            <p className="mt-1 text-[12px] text-muted">Carpeta de {expediente.nombre}</p>

            <label className="mt-4 flex flex-col gap-1.5 text-xs font-medium text-ink">
              Tipo De Archivo
              <Select value={modal} onChange={(e) => abrir(e.target.value as TipoDocumento)}>
                {TIPOS_DOCUMENTO.map((t) => <option key={t} value={t}>{ARCHIVOS[t].label}</option>)}
              </Select>
            </label>

            <label
              className="mt-3 flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line bg-surface px-4 py-7 text-center transition hover:border-ink"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const soltado = e.dataTransfer.files?.[0];
                if (soltado) setArchivo(soltado);
              }}
            >
              <span className="material-symbols-rounded text-2xl">upload_file</span>
              <span className="text-[13px] font-medium">{archivo ? archivo.name : 'Arrastra un archivo o haz clic aquí'}</span>
              <span className="text-[11px] text-muted">{archivo ? `${(archivo.size / 1024).toFixed(1)} KB` : ARCHIVOS[modal].desc}</span>
              <input
                type="file"
                className="sr-only"
                accept={ARCHIVOS[modal].accept}
                onChange={(e) => {
                  const elegido = e.target.files?.[0];
                  e.target.value = '';
                  if (elegido) setArchivo(elegido);
                }}
              />
            </label>

            {errorModal && <div className="mt-3"><Alert tone="err">{errorModal}</Alert></div>}

            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" sm onClick={cerrar} disabled={subiendo}>Cancelar</Button>
              <Button sm onClick={() => void subir()} disabled={!archivo || subiendo}>
                {subiendo ? 'Subiendo…' : 'Subir Archivo'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EditorNotas({ expediente, onGuardado }: { expediente: Expediente; onGuardado: (texto: string) => void }) {
  const [texto, setTexto] = useState(expediente.notas);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      await apiSolicitudes.actualizar(expediente.id, { observaciones: texto.trim() });
      onGuardado(texto.trim());
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="mt-4">
      {error && <Alert tone="err">{error}</Alert>}
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-ink">Notas De Entrevista</span>
        <Textarea rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </label>
      <Button sm className="mt-2" disabled={guardando} onClick={() => void guardar()}>
        Guardar Notas
      </Button>
    </div>
  );
}
