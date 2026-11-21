// Archivos: biblioteca de documentos con carpetas por responsable, mes y postulante.
// El permiso nace de la carpeta: como en SharePoint, cada solicitud es una carpeta
// y se ve solo si el rol tiene acceso a ella.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiDocumentos } from '../api/documentos';
import { apiSolicitudes } from '../api/solicitudes';
import { Alert, Avatar, Button, Card, CardTitle, Chip, Empty, Input, PageHeader, Select, Textarea } from '../components/ui';
import { ListaSharePointM365 } from '../components/m365/PanelesM365';
import { puede, useSesion } from '../context/SesionContext';
import { normalizarBusqueda } from '../lib/busqueda';
import { aExpedientes, type Expediente } from '../lib/expedientes';
import { TIPOS_DOCUMENTO, type Documento, type TipoDocumento } from '../lib/types';
import { useCarga } from '../lib/useCarga';

type Carpeta = {
  id: string;
  titulo: string;
  subtitulo: string;
  icono: string;
  tipo: 'responsable' | 'mes' | 'postulante';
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

// Biblioteca de documentos navegable por responsable, mes y postulante.
export function ArchivosPage() {
  const { solicitudId } = useParams();
  const { usuario } = useSesion();
  const { datos, setDatos, cargando, error, recargar } = useCarga(() => apiSolicitudes.listar({ limit: 200 }), []);
  const { datos: solicitudDirecta, error: errorDirecta, recargar: recargarDirecta } = useCarga(
    () => (solicitudId ? apiSolicitudes.obtener(solicitudId) : Promise.resolve(null)),
    [solicitudId],
  );
  const [camino, setCamino] = useState<string[]>([]);
  const [sharepoint, setSharepoint] = useState<string[] | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [aviso, setAviso] = useState('');
  const abierta = useRef<string | null>(null);
  const puedeVerM365 = usuario ? puede(usuario.rol, 'verM365') : false;
  const enSharepoint = sharepoint !== null;

  const todas = useMemo(() => {
    const lista = datos ?? [];
    return solicitudDirecta && !lista.some((s) => s.id === solicitudDirecta.id) ? [...lista, solicitudDirecta] : lista;
  }, [datos, solicitudDirecta]);

  // Regla de acceso: admin ve todas las carpetas; el resto ve su carpeta
  // (donde es responsable) y las solicitudes que siguen en curso, que son las
  // que necesitan guardar o abrir archivos. Las finalizadas de otros se ocultan.
  const visibles = useMemo(() => {
    if (usuario?.rol === 'admin') return todas;
    return todas.filter((s) => s.responsableId === usuario?.id || s.estado !== 'Finalizada');
  }, [todas, usuario]);

  const expedientes = useMemo(() => aExpedientes(visibles), [visibles]);
  const bloqueada = Boolean(solicitudDirecta) && !visibles.some((s) => s.id === solicitudDirecta!.id);

  // Abre directamente la carpeta del postulante cuando se llega desde su detalle.
  useEffect(() => {
    if (!solicitudId || bloqueada || abierta.current === solicitudId) return;
    const expediente = expedientes.find((e) => e.id === solicitudId);
    if (!expediente) return;
    abierta.current = solicitudId;
    setCamino([expediente.responsable, expediente.mes, expediente.id]);
  }, [solicitudId, expedientes, bloqueada]);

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

  const candidatosFiltrados = useMemo(() => {
    const q = normalizarBusqueda(busqueda.trim());
    return q ? candidatos.filter((e) => normalizarBusqueda(`${e.nombre} ${e.cargo}`).includes(q)) : candidatos;
  }, [candidatos, busqueda]);

  useEffect(() => {
    setBusqueda('');
  }, [responsable, mes]);

  const cuenta = (n: number) => `${n} ${n === 1 ? 'solicitud' : 'solicitudes'}`;

  let titulo = 'Responsables';
  const carpetas: Carpeta[] = [];
  if (!responsable) {
    for (const r of Object.keys(grupos)) {
      const n = Object.values(grupos[r]).reduce((t, lista) => t + lista.length, 0);
      carpetas.push({ id: r, titulo: r, subtitulo: cuenta(n), icono: 'person', tipo: 'responsable' });
    }
  } else if (!mes) {
    titulo = `${responsable} — Meses`;
    const fechaDe = (m: string) => grupos[responsable][m][0]?.solicitud.fechaSolicitud ?? '';
    const meses = Object.keys(grupos[responsable] ?? {}).sort((a, b) => {
      if (a === 'Sin fecha') return 1;
      if (b === 'Sin fecha') return -1;
      return fechaDe(a).localeCompare(fechaDe(b));
    });
    for (const m of meses) {
      carpetas.push({ id: m, titulo: m, subtitulo: cuenta(grupos[responsable][m].length), icono: 'calendar_month', tipo: 'mes' });
    }
  } else {
    titulo = `${responsable} — ${mes}`;
    for (const e of candidatosFiltrados) carpetas.push({ id: e.id, titulo: e.nombre, subtitulo: e.cargo, icono: 'description', tipo: 'postulante' });
  }

  const migas: { label: string; ir: () => void }[] = enSharepoint
    ? [
        {
          label: 'Reclutamiento',
          ir: () => {
            setSharepoint(null);
            setCamino([]);
          },
        },
        { label: 'SharePoint', ir: () => setSharepoint([]) },
        ...sharepoint.map((segmento, i) => ({
          label: segmento,
          ir: () => setSharepoint(sharepoint.slice(0, i + 1)),
        })),
      ]
    : [
        { label: 'Reclutamiento', ir: () => setCamino([]) },
        ...(responsable ? [{ label: responsable, ir: () => setCamino([responsable]) }] : []),
        ...(responsable && mes ? [{ label: mes, ir: () => setCamino([responsable, mes]) }] : []),
        ...(candidato
          ? [{ label: candidato.nombre, ir: () => setCamino([responsable ?? '', mes ?? '', candidato.id]) }]
          : []),
      ];

  // Cambia la carpeta actual según el nivel que se abrió.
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
        subtitle={
          usuario?.rol === 'admin'
            ? 'Biblioteca de documentos por responsable, mes y postulante.'
            : 'Biblioteca de documentos por responsable, mes y postulante. Ves tu carpeta y las solicitudes que siguen en curso.'
        }
      />
      {aviso && <p role="status" className="mb-4 text-[13px] text-muted">{aviso}</p>}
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

      {bloqueada ? (
        <Alert tone="err">
          No tienes acceso a esta carpeta.{' '}
          <Link to="/archivos" className="underline">
            Volver a Archivos
          </Link>
        </Alert>
      ) : cargando || cargandoDirecta ? (
        <Empty>Cargando…</Empty>
      ) : (
        <>
          <nav aria-label="Ruta de carpetas" className="mb-4 flex flex-wrap items-center gap-0.5 text-[13px]">
            {migas.map((m, i) => {
              const ultima = i === migas.length - 1;
              return (
                <span key={i} className="flex items-center gap-0.5">
                  {i > 0 && (
                    <span className="text-muted2" aria-hidden>
                      ›
                    </span>
                  )}
                  {ultima ? (
                    <span aria-current="page" className="rounded-lg bg-surface px-2.5 py-1.5 font-semibold text-ink">
                      {m.label}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="rounded-lg px-2.5 py-1.5 font-medium text-muted transition hover:bg-surface hover:text-ink"
                      onClick={m.ir}
                    >
                      {m.label}
                    </button>
                  )}
                </span>
              );
            })}
          </nav>

          {enSharepoint ? (
            <Card>
              <CardTitle
                title="Biblioteca de SharePoint"
                description="Archivos reales de la biblioteca de Reclutamiento. Solo lectura."
                actions={<Chip>Solo lectura</Chip>}
              />
              <ListaSharePointM365
                ruta={(sharepoint ?? []).join('/')}
                alEntrar={(nombre) => setSharepoint([...(sharepoint ?? []), nombre])}
              />
            </Card>
          ) : (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
            <Card>
              <h3 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">{titulo}</h3>
              {mes && candidatos.length > 5 && (
                <div className="mt-3">
                  <Input
                    aria-label="Buscar postulante"
                    placeholder="Buscar por nombre o cargo"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                  />
                  {busqueda.trim() && (
                    <p className="mt-1.5 text-[12px] text-muted">
                      {candidatosFiltrados.length} de {candidatos.length}
                    </p>
                  )}
                </div>
              )}
              <div className={`mt-3 ${mes ? 'max-h-[60vh] overflow-y-auto pr-1' : ''}`}>
                {carpetas.length === 0 && <Empty>{mes && busqueda.trim() ? 'Sin resultados' : 'Sin Carpetas'}</Empty>}
                {carpetas.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => abrir(c)}
                    className="group mb-2.5 flex w-full items-center gap-3 rounded-xl border border-line bg-paper px-3.5 py-3 text-left transition last:mb-0 hover:border-ink hover:bg-surface"
                  >
                    {c.tipo === 'postulante' ? (
                      <Avatar name={c.titulo} size={36} />
                    ) : (
                      <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg bg-surface text-ink transition group-hover:bg-paper">
                        <span className="material-symbols-rounded text-[18px]" aria-hidden>
                          {c.icono}
                        </span>
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-ink">{c.titulo}</span>
                      <span className="mt-0.5 block truncate text-[12px] text-muted">{c.subtitulo}</span>
                    </span>
                    <span className="material-symbols-rounded text-[18px] text-muted2" aria-hidden>
                      chevron_right
                    </span>
                  </button>
                ))}
              </div>

              {!responsable && puedeVerM365 && (
                <div className="mt-3 border-t border-line pt-3">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Microsoft 365</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSharepoint([]);
                      setCamino([]);
                    }}
                    className="group flex w-full items-center gap-3 rounded-xl border border-line bg-paper px-3.5 py-3 text-left transition hover:border-ink hover:bg-surface"
                  >
                    <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg bg-surface text-ink transition group-hover:bg-paper">
                      <span className="material-symbols-rounded text-[18px]" aria-hidden>
                        cloud
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-ink">SharePoint</span>
                      <span className="mt-0.5 block truncate text-[12px] text-muted">
                        Biblioteca de Reclutamiento · Solo lectura
                      </span>
                    </span>
                    <span className="material-symbols-rounded text-[18px] text-muted2" aria-hidden>
                      chevron_right
                    </span>
                  </button>
                </div>
              )}
            </Card>

            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">
                  {candidato ? candidato.nombre : 'Documentos'}
                </h3>
                {candidato && (
                  <div className="flex items-center gap-2">
                    <Chip tone={candidato.estado === 'Finalizada' ? 'neutral' : 'mint'} solid={candidato.estado === 'Finalizada'}>
                      {candidato.estado}
                    </Chip>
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
                    <p className="mt-3 text-[13px] text-muted">
                      Categoría de la evaluación: <Chip>{candidato.categoria}</Chip>
                    </p>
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
          )}
        </>
      )}
    </div>
  );
}

// Documentos y notas de una carpeta: subir, reemplazar y descargar archivos.
function DocumentosCandidato({ expediente, onAviso }: { expediente: Expediente; onAviso: (texto: string) => void }) {
  const { datos, cargando, error, recargar } = useCarga(() => apiDocumentos.listar(expediente.id), [expediente.id]);
  const [modal, setModal] = useState<TipoDocumento | null>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [errorAccion, setErrorAccion] = useState('');
  const [errorModal, setErrorModal] = useState('');

  const documentos = datos ?? [];

  // Abre el modal para subir o reemplazar un documento de un tipo.
  function abrir(tipo: TipoDocumento) {
    setModal(tipo);
    setArchivo(null);
    setErrorModal('');
  }

  // No cierra el modal mientras hay una subida en curso.
  function cerrar() {
    if (subiendo) return;
    setModal(null);
    setArchivo(null);
    setErrorModal('');
  }

  // Valida tamaño y formato y luego sube el archivo a la carpeta.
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

  // Descarga el documento autenticado o abre su enlace externo.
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

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[13px] font-semibold text-ink">Archivos De La Carpeta</p>
          <p className="text-[12px] text-muted">Haz clic en un documento para subirlo o reemplazarlo.</p>
        </div>
        <Button sm onClick={() => abrir('cv')}>
          Subir Archivo
        </Button>
      </div>

      {TIPOS_DOCUMENTO.map((tipo) => {
        const meta = ARCHIVOS[tipo];
        const documento = documentos.find((d) => d.tipo === tipo);
        const detalle = documento
          ? documento.url
            ? 'Enlace externo'
            : `${(documento.bytes / 1024).toFixed(1)} KB`
          : meta.desc;
        return (
          <div
            key={tipo}
            className="relative mb-2.5 flex items-center gap-3 rounded-xl border border-line bg-paper px-4 py-3 transition last:mb-0 hover:bg-surface"
          >
            <button
              type="button"
              onClick={() => abrir(tipo)}
              aria-label={`Subir o reemplazar ${meta.label}`}
              className="absolute inset-0 rounded-xl"
            />
            <span className="relative grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg bg-surface">
              <span className="material-symbols-rounded text-[20px]" aria-hidden>
                {meta.icon}
              </span>
            </span>
            <span className="relative min-w-0 flex-1">
              <b className="block truncate text-[13px] font-medium text-ink">{documento?.nombreOriginal ?? meta.label}</b>
              <span className="mt-0.5 block truncate text-[12px] text-muted">
                {documento ? detalle : meta.desc}
              </span>
            </span>
            <Chip tone={documento ? 'mint' : 'peach'} className="relative">
              {documento ? 'Subido' : 'Pendiente'}
            </Chip>
            {documento && (
              <button
                type="button"
                onClick={() => void descargar(documento)}
                aria-label={`Descargar ${meta.label}`}
                title="Descargar"
                className="relative z-10 grid h-8 w-8 flex-shrink-0 place-items-center rounded-lg border border-line bg-paper text-ink transition hover:bg-surface"
              >
                <span className="material-symbols-rounded text-[18px]" aria-hidden>
                  download
                </span>
              </button>
            )}
          </div>
        );
      })}

      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) cerrar();
          }}
        >
          <div role="dialog" aria-modal="true" aria-label="Subir Archivo" className="w-full max-w-md rounded-2xl border border-line bg-paper p-5 shadow-xl">
            <h3 className="text-base font-semibold">Subir Archivo</h3>
            <p className="mt-1 text-[12px] text-muted">Carpeta de {expediente.nombre}</p>

            <label className="mt-4 flex flex-col gap-1.5 text-xs font-medium text-ink">
              Tipo De Archivo
              <Select value={modal} onChange={(e) => abrir(e.target.value as TipoDocumento)}>
                {TIPOS_DOCUMENTO.map((t) => (
                  <option key={t} value={t}>
                    {ARCHIVOS[t].label}
                  </option>
                ))}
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

            {errorModal && (
              <div className="mt-3">
                <Alert tone="err">{errorModal}</Alert>
              </div>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" sm onClick={cerrar} disabled={subiendo}>
                Cancelar
              </Button>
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

// Editor de notas de entrevista guardadas en la solicitud.
function EditorNotas({ expediente, onGuardado }: { expediente: Expediente; onGuardado: (texto: string) => void }) {
  const [texto, setTexto] = useState(expediente.notas);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sinCambios = texto === expediente.notas;

  // Guarda las notas en la solicitud y avisa al componente padre.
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
    <div className="mt-4 border-t border-line pt-4">
      {error && <Alert tone="err">{error}</Alert>}
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-ink">Notas De Entrevista</span>
        <Textarea rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </label>
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="text-[12px] text-muted">Se guardan en la solicitud.</span>
        <Button sm disabled={guardando || sinCambios} onClick={() => void guardar()}>
          {guardando ? 'Guardando…' : 'Guardar Notas'}
        </Button>
      </div>
    </div>
  );
}
