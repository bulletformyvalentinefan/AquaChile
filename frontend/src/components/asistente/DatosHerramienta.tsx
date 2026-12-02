// Render legible de los resultados de herramientas del agente. Cada nombre
// tiene su vista; cualquier forma desconocida cae en un <details> con JSON.
import type { ReactNode } from 'react';
import { enlaceHttps } from '../../lib/enlaces';
import { Avatar, Chip, toneEstado } from '../ui';
import type { ResultadoHerramienta } from '../../lib/tiposAsistente';

type Dato = Record<string, unknown>;

const TITULOS: Record<string, string> = {
  ver_ficha: 'Ficha del candidato',
  listar_solicitudes: 'Solicitudes',
  buscar_postulacion: 'Postulaciones',
  listar_postulaciones: 'Postulaciones',
  ver_postulacion: 'Postulación',
  buscar_postulaciones_ats: 'Búsqueda ATS',
  ver_carpeta: 'Carpeta de SharePoint',
  buscar_persona: 'Coincidencias',
  ver_correos: 'Correos',
  ver_planner: 'Tablero de Planner',
  ver_estadisticas: 'Indicadores',
};

const ICONOS: Record<string, string> = {
  ver_ficha: 'badge',
  listar_solicitudes: 'list_alt',
  buscar_postulacion: 'person_search',
  listar_postulaciones: 'inbox',
  ver_postulacion: 'description',
  ver_carpeta: 'folder',
  buscar_postulaciones_ats: 'filter_alt',
  buscar_persona: 'person_search',
  ver_correos: 'mail',
  ver_planner: 'view_kanban',
  ver_estadisticas: 'monitoring',
};

const ETIQUETAS_INDICADOR: Record<string, string> = {
  totalCandidatos: 'Candidatos',
  pendientes: 'Pendientes',
  enProceso: 'En proceso',
  finalizadas: 'Finalizadas',
  postulacionesPendientes: 'Postulaciones pendientes',
  sinResponsable: 'Sin responsable',
  asignadas: 'Asignadas',
  entrevistasSemana: 'Entrevistas esta semana',
  evaluacionesCompletadas: 'Evaluaciones completadas',
  total: 'Total',
  enRevision: 'En revisión',
  publicadas: 'Publicadas',
  cerradas: 'Cerradas',
};

const obj = (valor: unknown): Dato =>
  valor && typeof valor === 'object' && !Array.isArray(valor) ? (valor as Dato) : {};

const arr = (valor: unknown): unknown[] => (Array.isArray(valor) ? valor : []);

const objetos = (valor: unknown): Dato[] =>
  arr(valor)
    .map(obj)
    .filter((item) => Object.keys(item).length > 0);

const txt = (valor: unknown): string =>
  typeof valor === 'string' ? valor : typeof valor === 'number' ? String(valor) : '';

const num = (valor: unknown): number | null =>
  typeof valor === 'number' && Number.isFinite(valor) ? valor : null;

function humanizar(clave: string): string {
  const texto = clave.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').trim();
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : clave;
}

function enlaceSeguro(valor: unknown): string | undefined {
  const texto = txt(valor);
  if (!texto) return undefined;
  try {
    const url = new URL(texto);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function fecha(valor: unknown): string {
  const texto = txt(valor);
  if (!texto) return '—';
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(texto) ? `${texto}T12:00:00` : texto);
  return Number.isNaN(d.getTime())
    ? texto
    : d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
}

function fechaHora(fechaValor: unknown, horaValor: unknown): string {
  const dia = fecha(fechaValor);
  if (dia === '—') return '—';
  const hora = txt(horaValor);
  return hora ? `${dia} ${hora}` : dia;
}

function peso(valor: unknown): string {
  const bytes = num(valor);
  if (bytes === null) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function toneEntrega(estado: string): 'exito' | 'rechazo' | 'pendiente' | 'neutral' {
  const clave = estado.trim().toLowerCase();
  if (['entregado', 'delivered', 'enviado', 'sent', 'ok'].includes(clave)) return 'exito';
  if (['fallido', 'failed', 'error', 'rebotado', 'bounced'].includes(clave)) return 'rechazo';
  if (['pendiente', 'pending', 'encolado', 'queued'].includes(clave)) return 'pendiente';
  return 'neutral';
}

function SinDatos({ children = 'Sin datos disponibles.' }: { children?: ReactNode }) {
  return <p className="text-[12px] text-muted">{children}</p>;
}

function Subtitulo({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-1.5">
      <h4 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">{children}</h4>
      {extra}
    </div>
  );
}

function Tabla({ cabeceras, children }: { cabeceras: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] border-collapse text-left text-[12px]">
        <thead>
          <tr className="border-b border-line text-[10px] uppercase tracking-[0.1em] text-muted2">
            {cabeceras.map((cabecera) => (
              <th key={cabecera} scope="col" className="whitespace-nowrap px-2 py-1.5 font-medium">
                {cabecera}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

function ListaDocumentos({ documentos }: { documentos: Dato[] }) {
  if (!documentos.length) return <SinDatos>Sin documentos.</SinDatos>;
  return (
    <ul className="space-y-1">
      {documentos.map((documento, i) => {
        const nombre = txt(documento.nombre) || 'Documento';
        const url = enlaceSeguro(documento.url);
        return (
          <li key={`${nombre}-${i}`} className="flex min-w-0 items-center gap-1.5 text-[11px]">
            <span className="material-symbols-rounded shrink-0 text-[15px] text-muted2" aria-hidden>
              description
            </span>
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="truncate underline-offset-2 hover:underline"
              >
                {nombre}
              </a>
            ) : (
              <span className="truncate">{nombre}</span>
            )}
            {txt(documento.tipo) && (
              <span className="shrink-0 text-[10px] text-muted2">· {txt(documento.tipo)}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Ficha({ datos }: { datos: Dato }) {
  const candidato = obj(datos.candidato);
  const solicitudes = objetos(datos.solicitudes);
  const evaluaciones = objetos(datos.evaluaciones);
  const documentos = objetos(datos.documentos);
  const proxima = txt(datos.proximaAccion);
  const nombre = txt(candidato.nombre);

  if (!nombre && !solicitudes.length && !evaluaciones.length && !documentos.length && !proxima) {
    return <SinDatos />;
  }

  return (
    <div className="space-y-3">
      {(nombre || txt(candidato.correo) || txt(candidato.cargo)) && (
        <div className="flex items-start gap-2.5">
          <Avatar name={nombre || '?'} size={36} />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-ink">
              {nombre || 'Candidato sin nombre'}
            </p>
            <p className="text-[11px] text-muted">
              {[txt(candidato.cargo), txt(candidato.familia)].filter(Boolean).join(' · ') || 'Sin cargo'}
            </p>
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-muted">
              {txt(candidato.correo) && <span>{txt(candidato.correo)}</span>}
              {txt(candidato.telefono) && <span>{txt(candidato.telefono)}</span>}
            </p>
          </div>
        </div>
      )}

      {proxima && (
        <p className="flex items-center gap-1.5 rounded-lg bg-mint px-2.5 py-1.5 text-[11px] text-ink">
          <span className="material-symbols-rounded text-[15px]" aria-hidden>
            flag
          </span>
          <span>
            <b className="font-semibold">Próxima acción:</b> {proxima}
          </span>
        </p>
      )}

      {solicitudes.length > 0 && (
        <div className="space-y-1.5">
          <Subtitulo extra={<Chip>{solicitudes.length}</Chip>}>Solicitudes</Subtitulo>
          <Tabla cabeceras={['Cargo', 'Estado', 'Etapa', 'Responsable', 'Entrevista']}>
            {solicitudes.map((solicitud, i) => (
              <tr key={txt(solicitud.id) || i} className="align-top">
                <td className="px-2 py-1.5">
                  <p className="font-medium text-ink">{txt(solicitud.cargo) || '—'}</p>
                  <p className="text-[10px] text-muted2">{txt(solicitud.familia)}</p>
                </td>
                <td className="px-2 py-1.5">
                  {txt(solicitud.estado) ? (
                    <Chip tone={toneEstado(txt(solicitud.estado))}>{txt(solicitud.estado)}</Chip>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="px-2 py-1.5 text-muted">{txt(solicitud.etapaPlanner) || '—'}</td>
                <td className="px-2 py-1.5 text-muted">{txt(solicitud.responsable) || '—'}</td>
                <td className="whitespace-nowrap px-2 py-1.5 text-muted">
                  {fechaHora(solicitud.fechaEntrevista, solicitud.horaEntrevista)}
                </td>
              </tr>
            ))}
          </Tabla>
        </div>
      )}

      {evaluaciones.length > 0 && (
        <div className="space-y-1.5">
          <Subtitulo>Evaluaciones</Subtitulo>
          <Tabla cabeceras={['Fecha', 'Resultado', 'Estado', 'Observaciones']}>
            {evaluaciones.map((evaluacion, i) => (
              <tr key={txt(evaluacion.id) || i} className="align-top">
                <td className="whitespace-nowrap px-2 py-1.5 text-muted">
                  {fecha(evaluacion.fecha)}
                </td>
                <td className="px-2 py-1.5 font-medium text-ink">
                  {txt(evaluacion.resultado) || '—'}
                </td>
                <td className="px-2 py-1.5">
                  {txt(evaluacion.estado) ? (
                    <Chip tone={toneEstado(txt(evaluacion.estado))}>{txt(evaluacion.estado)}</Chip>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="max-w-[220px] px-2 py-1.5 text-muted">
                  <span className="line-clamp-2">{txt(evaluacion.observaciones) || '—'}</span>
                </td>
              </tr>
            ))}
          </Tabla>
        </div>
      )}

      {documentos.length > 0 && (
        <div className="space-y-1.5">
          <Subtitulo>Documentos</Subtitulo>
          <ListaDocumentos documentos={documentos} />
        </div>
      )}
    </div>
  );
}

function Solicitudes({ datos }: { datos: Dato }) {
  const solicitudes = objetos(datos.solicitudes);
  const total = num(datos.total) ?? solicitudes.length;

  return (
    <div className="space-y-2">
      <p className="text-[11px] text-muted">
        {total} {total === 1 ? 'solicitud' : 'solicitudes'}
        {total > solicitudes.length ? ` · mostrando ${solicitudes.length}` : ''}
      </p>
      {solicitudes.length > 0 ? (
        <Tabla cabeceras={['Nombre', 'Cargo', 'Estado', 'Etapa', 'Responsable', 'Entrevista']}>
          {solicitudes.map((solicitud, i) => (
            <tr key={txt(solicitud.id) || i} className="align-top">
              <td className="px-2 py-1.5 font-medium text-ink">
                {txt(solicitud.candidatoNombre) || '—'}
              </td>
              <td className="px-2 py-1.5">
                <p className="text-muted">{txt(solicitud.cargo) || '—'}</p>
                <p className="text-[10px] text-muted2">{txt(solicitud.familia)}</p>
              </td>
              <td className="px-2 py-1.5">
                {txt(solicitud.estado) ? (
                  <Chip tone={toneEstado(txt(solicitud.estado))}>{txt(solicitud.estado)}</Chip>
                ) : (
                  '—'
                )}
              </td>
              <td className="px-2 py-1.5 text-muted">{txt(solicitud.etapaPlanner) || '—'}</td>
              <td className="px-2 py-1.5 text-muted">{txt(solicitud.responsable) || '—'}</td>
              <td className="whitespace-nowrap px-2 py-1.5 text-muted">
                {fechaHora(solicitud.fechaEntrevista, solicitud.horaEntrevista)}
              </td>
            </tr>
          ))}
        </Tabla>
      ) : (
        <SinDatos>Sin solicitudes.</SinDatos>
      )}
    </div>
  );
}

function Postulaciones({ datos }: { datos: Dato }) {
  const postulaciones = objetos(datos.postulaciones);
  const total = num(datos.total) ?? postulaciones.length;

  return (
    <div className="space-y-2">
      <p className="text-[11px] text-muted">
        {total} {total === 1 ? 'postulación' : 'postulaciones'}
        {total > postulaciones.length ? ` · mostrando ${postulaciones.length}` : ''}
      </p>
      {postulaciones.length > 0 ? (
        <Tabla cabeceras={['Nombre', 'Cargo', 'Estado', 'Recibida']}>
          {postulaciones.map((postulacion, i) => (
            <tr key={txt(postulacion.id) || i} className="align-top">
              <td className="px-2 py-1.5">
                <p className="font-medium text-ink">{txt(postulacion.nombre) || '—'}</p>
                <p className="text-[10px] text-muted2">{txt(postulacion.correo)}</p>
                {txt(postulacion.cvNombre) && (
                  <p className="text-[10px] text-muted2">
                    CV: {enlaceHttps(txt(postulacion.cvUrl))
                      ? <a className="underline" href={enlaceHttps(txt(postulacion.cvUrl))} target="_blank" rel="noopener noreferrer">{txt(postulacion.cvNombre)}</a>
                      : txt(postulacion.cvNombre)}
                  </p>
                )}
                {postulacion.sinTexto === true && (
                  <Chip tone="pendiente" className="mt-1 !h-5 !px-2 !text-[9px]">CV sin texto: revisar manual</Chip>
                )}
                {Array.isArray(postulacion.coincidencias) && postulacion.coincidencias.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {(postulacion.coincidencias as unknown[]).map((coincidencia, j) => (
                      <Chip key={`${txt(coincidencia)}-${j}`} tone="exito" className="!h-5 !px-2 !text-[9px]">
                        {txt(coincidencia)}
                      </Chip>
                    ))}
                  </div>
                )}
                {txt(postulacion.extracto) && (
                  <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-muted">
                    “{txt(postulacion.extracto)}”
                  </p>
                )}
              </td>
              <td className="px-2 py-1.5 text-muted">{txt(postulacion.cargo) || '—'}</td>
              <td className="px-2 py-1.5">
                {txt(postulacion.estado) ? (
                  <Chip tone={toneEstado(txt(postulacion.estado))}>{txt(postulacion.estado)}</Chip>
                ) : (
                  '—'
                )}
              </td>
              <td className="whitespace-nowrap px-2 py-1.5 text-muted">
                {fecha(postulacion.creadoEn)}
              </td>
            </tr>
          ))}
        </Tabla>
      ) : (
        <SinDatos>Sin postulaciones.</SinDatos>
      )}
    </div>
  );
}

function Ats({ datos }: { datos: Dato }) {
  const grupos = [
    { titulo: 'Coincidentes', grupo: obj(datos.coincidentes) },
    { titulo: 'No coincidentes con texto', grupo: obj(datos.noCoincidentes) },
    { titulo: 'CV sin texto', grupo: obj(datos.sinTexto) },
  ];
  const total = num(datos.totalAnalizados) ?? 0;
  const filtro = obj(datos.filtro);
  const cargo = txt(filtro.cargo);
  const keywords = arr(filtro.keywords).map(txt).filter(Boolean);

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-muted">
        {total} postulaciones analizadas
        {cargo ? ` · Cargo: ${cargo}` : ''}
        {keywords.length ? ` · Palabras: ${keywords.join(', ')}` : ''}
        {datos.posiblementeHayMas === true ? ' · hay más resultados' : ''}
      </p>
      {grupos.map(({ titulo, grupo }) => {
        const muestra = objetos(grupo.muestra);
        const cantidad = num(grupo.total) ?? muestra.length;
        return (
          <details key={titulo} className="overflow-hidden rounded-lg border border-line bg-paper">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-2.5 py-2 [&::-webkit-details-marker]:hidden">
              <span className="text-[11px] font-semibold text-ink">{titulo}</span>
              <Chip>{cantidad}</Chip>
            </summary>
            <div className="border-t border-line px-2.5 py-2">
              {muestra.length === 0 ? (
                <SinDatos>Sin registros en esta muestra.</SinDatos>
              ) : (
                <ul className="divide-y divide-line">
                  {muestra.map((item, i) => (
                    <li key={txt(item.postulacionId) || i} className="py-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <p className="text-[12px] font-medium text-ink">{txt(item.nombre) || '—'}</p>
                        <p className="text-[10px] text-muted">{txt(item.cargo)}</p>
                      </div>
                      {Array.isArray(item.coincidencias) && item.coincidencias.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {(item.coincidencias as unknown[]).map((c, j) => (
                            <Chip key={`${txt(c)}-${j}`} tone="exito" className="!h-5 !px-2 !text-[9px]">
                              {txt(c)}
                            </Chip>
                          ))}
                        </div>
                      )}
                      {txt(item.extracto) && (
                        <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-muted">“{txt(item.extracto)}”</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        );
      })}
    </div>
  );
}

function Carpeta({ datos }: { datos: Dato }) {
  const ruta = txt(datos.ruta);
  const url = enlaceSeguro(datos.url);
  const archivos = objetos(datos.archivos);
  const documentos = objetos(datos.documentos);

  if (!ruta && !url && !archivos.length && !documentos.length) return <SinDatos />;

  return (
    <div className="space-y-2.5">
      <div className="flex min-w-0 items-center gap-1.5 text-[11px]">
        <span className="material-symbols-rounded shrink-0 text-[16px] text-muted2" aria-hidden>
          folder
        </span>
        <code
          className="min-w-0 flex-1 truncate rounded bg-surface px-1.5 py-0.5 text-[10px] text-ink"
          title={ruta}
        >
          {ruta || 'Carpeta sin ruta'}
        </code>
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 text-[11px] font-medium text-ink underline underline-offset-2"
          >
            Abrir
          </a>
        )}
      </div>

      {archivos.length > 0 && (
        <div className="space-y-1.5">
          <Subtitulo>Archivos</Subtitulo>
          <Tabla cabeceras={['Archivo', 'Tipo', 'Tamaño']}>
            {archivos.map((archivo, i) => {
              const nombre = txt(archivo.nombre) || 'Archivo';
              const enlace = enlaceSeguro(archivo.url);
              const esCarpeta = archivo.esCarpeta === true;
              return (
                <tr key={`${nombre}-${i}`}>
                  <td className="px-2 py-1.5">
                    {enlace ? (
                      <a
                        href={enlace}
                        target="_blank"
                        rel="noreferrer"
                        className="underline-offset-2 hover:underline"
                      >
                        {nombre}
                      </a>
                    ) : (
                      nombre
                    )}
                  </td>
                  <td className="px-2 py-1.5 text-muted">
                    {esCarpeta ? 'Carpeta' : txt(archivo.tipo) || 'Archivo'}
                  </td>
                  <td className="whitespace-nowrap px-2 py-1.5 text-muted">
                    {esCarpeta ? '—' : peso(archivo.tamano)}
                  </td>
                </tr>
              );
            })}
          </Tabla>
        </div>
      )}

      {documentos.length > 0 && (
        <div className="space-y-1.5">
          <Subtitulo>Documentos</Subtitulo>
          <ListaDocumentos documentos={documentos} />
        </div>
      )}
    </div>
  );
}

function Buscar({ datos }: { datos: Dato }) {
  const resultados = objetos(datos.resultados);
  const total = num(datos.total) ?? resultados.length;

  return (
    <div className="space-y-1.5">
      <p className="text-[11px] text-muted">
        {total} {total === 1 ? 'coincidencia' : 'coincidencias'}
      </p>
      {resultados.length > 0 ? (
        <ul className="divide-y divide-line">
          {resultados.map((resultado, i) => (
            <li
              key={txt(resultado.candidatoId) || i}
              className="flex flex-wrap items-center justify-between gap-2 py-1.5"
            >
              <div className="min-w-0">
                <p className="truncate text-[12px] font-medium text-ink">
                  {txt(resultado.nombre) || '—'}
                </p>
                <p className="truncate text-[10px] text-muted">
                  {[txt(resultado.cargo), txt(resultado.correo)].filter(Boolean).join(' · ') ||
                    'Sin cargo'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {txt(resultado.etapaPlanner) && (
                  <span className="text-[10px] text-muted2">{txt(resultado.etapaPlanner)}</span>
                )}
                {txt(resultado.estado) ? (
                  <Chip tone={toneEstado(txt(resultado.estado))}>{txt(resultado.estado)}</Chip>
                ) : (
                  <Chip>Sin proceso</Chip>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <SinDatos>Sin coincidencias.</SinDatos>
      )}
    </div>
  );
}

function Correos({ datos }: { datos: Dato }) {
  const mensajes = objetos(datos.mensajes);
  if (!mensajes.length) return <SinDatos>Sin correos registrados.</SinDatos>;

  return (
    <ul className="space-y-1.5">
      {mensajes.map((mensaje, i) => {
        const entrega = txt(mensaje.entregaEstado) || txt(mensaje.estado);
        return (
          <li key={`${txt(mensaje.destinatario)}-${i}`} className="rounded-lg border border-line bg-surface px-2.5 py-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <p className="min-w-0 truncate text-[12px] font-medium text-ink">
                {txt(mensaje.destinatario) || 'Sin destinatario'}
              </p>
              {entrega ? <Chip tone={toneEntrega(entrega)}>{entrega}</Chip> : <Chip>Sin estado</Chip>}
            </div>
            <p className="mt-0.5 text-[10px] text-muted">
              {[
                humanizar(txt(mensaje.plantilla)),
                txt(mensaje.estado),
                mensaje.creadoEn ? fecha(mensaje.creadoEn) : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {txt(mensaje.ultimoError) && (
              <p className="mt-0.5 text-[10px] text-danger">{txt(mensaje.ultimoError)}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Planner({ datos }: { datos: Dato }) {
  const buckets = objetos(datos.buckets);
  const tareas = objetos(datos.tareas);
  const etapas = buckets.map((bucket) => txt(bucket.nombre)).filter(Boolean);

  if (!etapas.length && !tareas.length) return <SinDatos />;

  return (
    <div className="space-y-2">
      {etapas.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {etapas.map((etapa) => (
            <span
              key={etapa}
              className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] text-ink"
            >
              {etapa}
            </span>
          ))}
        </div>
      )}
      {tareas.length > 0 ? (
        <Tabla cabeceras={['Tarea', 'Etapa', 'Candidato', 'Cargo', 'Estado']}>
          {tareas.map((tarea, i) => (
            <tr key={txt(tarea.id) || i} className="align-top">
              <td className="px-2 py-1.5 font-medium text-ink">
                {txt(tarea.titulo) || txt(tarea.title) || txt(tarea.nombre) || '—'}
              </td>
              <td className="px-2 py-1.5 text-muted">
                {txt(tarea.bucketNombre) || txt(tarea.etapa) || '—'}
              </td>
              <td className="px-2 py-1.5">{txt(tarea.candidatoNombre) || '—'}</td>
              <td className="px-2 py-1.5 text-muted">{txt(tarea.cargo) || '—'}</td>
              <td className="px-2 py-1.5">
                {txt(tarea.estado) ? (
                  <Chip tone={toneEstado(txt(tarea.estado))}>{txt(tarea.estado)}</Chip>
                ) : (
                  '—'
                )}
              </td>
            </tr>
          ))}
        </Tabla>
      ) : (
        <SinDatos>Sin tareas en el tablero.</SinDatos>
      )}
    </div>
  );
}

function Estadisticas({ datos }: { datos: Dato }) {
  const panel = obj(datos.panel);
  const indicadores = obj(panel.indicadores);
  const entradas = Object.entries(indicadores).filter(
    ([, valor]) => typeof valor === 'number' || typeof valor === 'string',
  );

  if (!entradas.length) return <SinDatos />;

  return (
    <div className="space-y-2">
      {txt(panel.alcance) && (
        <p className="text-[10px] uppercase tracking-[0.1em] text-muted2">
          Alcance: {txt(panel.alcance)}
        </p>
      )}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {entradas.map(([clave, valor]) => (
          <div key={clave} className="rounded-lg border border-line bg-surface px-2.5 py-2">
            <p className="text-[10px] leading-snug text-muted">
              {ETIQUETAS_INDICADOR[clave] ?? humanizar(clave)}
            </p>
            <p className="mt-0.5 text-[18px] font-semibold leading-none text-ink tabular-nums">
              {String(valor)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Json({ datos }: { datos: unknown }) {
  return (
    <details className="text-[11px]">
      <summary className="cursor-pointer text-muted">Ver datos técnicos</summary>
      <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-surface p-2 text-[10px] leading-snug text-muted">
        {JSON.stringify(datos ?? {}, null, 2)}
      </pre>
    </details>
  );
}

function Contenido({ nombre, datos, original }: { nombre: string; datos: Dato; original: unknown }) {
  switch (nombre) {
    case 'ver_ficha':
      return <Ficha datos={datos} />;
    case 'listar_solicitudes':
      return <Solicitudes datos={datos} />;
    case 'buscar_postulacion':
      return <Postulaciones datos={datos} />;
    case 'listar_postulaciones':
      return <Postulaciones datos={datos} />;
    case 'ver_postulacion':
      return <Postulaciones datos={datos} />;
    case 'buscar_postulaciones_ats':
      return <Ats datos={datos} />;
    case 'ver_carpeta':
      return <Carpeta datos={datos} />;
    case 'buscar_persona':
      return <Buscar datos={datos} />;
    case 'ver_correos':
      return <Correos datos={datos} />;
    case 'ver_planner':
      return <Planner datos={datos} />;
    case 'ver_estadisticas':
      return <Estadisticas datos={datos} />;
    default:
      return <Json datos={original} />;
  }
}

export function DatosHerramienta({ resultados }: { resultados: ResultadoHerramienta[] }) {
  if (!resultados.length) return null;

  return (
    <div className="mt-2 space-y-2">
      {resultados.map((resultado, i) => {
        const titulo = Object.hasOwn(TITULOS, resultado.nombre)
          ? TITULOS[resultado.nombre]
          : resultado.nombre;
        return (
          <section
            key={`${resultado.nombre}-${i}`}
            aria-label={titulo}
            className="overflow-hidden rounded-lg border border-line bg-paper"
          >
            <header className="flex items-center gap-1.5 border-b border-line px-2.5 py-1.5">
              <span className="material-symbols-rounded text-[16px] text-muted2" aria-hidden>
                {ICONOS[resultado.nombre] ?? 'build'}
              </span>
              <h3 className="text-[11px] font-semibold text-ink">{titulo}</h3>
            </header>
            <div className="px-2.5 py-2">
              <Contenido
                nombre={resultado.nombre}
                datos={obj(resultado.resultado)}
                original={resultado.resultado}
              />
            </div>
          </section>
        );
      })}
    </div>
  );
}
