// Carpeta del candidato (Etapa 1): lista CV, descriptor, informe y pauta, permite
// descargarlos y completar lo que falte si la creación automática falló.
import { useCallback, useEffect, useState } from 'react';
import { documentosFaltantes, ETIQUETA_DOCUMENTO, formatoBytes, TIPOS_DOCUMENTO, validarArchivo } from '../lib/carpetas';
import { GRUPOS, plantillasDe } from '../lib/plantillas';
import { useSolicitudes } from '../lib/SolicitudesContext';
import type { ArchivosSolicitud, Documento, Solicitud } from '../lib/types';
import { Alert, Button, Card, Input } from './ui';

export function CarpetaCandidato({ solicitud: s, erroresIniciales = [] }: { solicitud: Solicitud; erroresIniciales?: string[] }) {
  const { listarDocumentos, prepararCarpeta, urlDescarga, modo } = useSolicitudes();
  const [docs, setDocs] = useState<Documento[] | null>(null);
  const [errores, setErrores] = useState<string[]>(erroresIniciales);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [archivos, setArchivos] = useState<ArchivosSolicitud>({});
  const [trabajando, setTrabajando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setDocs(await listarDocumentos(s.id));
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(e instanceof Error ? e.message : 'error desconocido');
      setDocs([]);
    }
  }, [listarDocumentos, s.id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  if (docs === null) return <Card>Cargando carpeta…</Card>;

  const faltan = documentosFaltantes(docs);
  const pideArchivo = faltan.filter((t) => t === 'cv' || t === 'descriptor');
  const erroresArchivo = pideArchivo.map((t) => (archivos[t] ? validarArchivo(archivos[t]!, ETIQUETA_DOCUMENTO[t]) : undefined)).filter(Boolean);
  const puedeCompletar = pideArchivo.every((t) => archivos[t]) && erroresArchivo.length === 0;
  const { grupo } = plantillasDe(s.familia);

  async function completar() {
    setTrabajando(true);
    try {
      const r = await prepararCarpeta(s, archivos);
      setDocs(r.documentos);
      setErrores(r.errores);
      setErrorCarga(null);
      setArchivos({});
    } catch (e) {
      setErrores([e instanceof Error ? e.message : 'No se pudo completar la carpeta']);
    } finally {
      setTrabajando(false);
    }
  }

  async function descargar(doc: Documento) {
    try {
      const url = await urlDescarga(doc);
      if (url) window.location.assign(url);
    } catch (e) {
      setErrores([e instanceof Error ? e.message : 'No se pudo descargar']);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap justify-between gap-2 mb-1">
        <h2 className="font-semibold">Carpeta del candidato</h2>
        <span className="text-xs text-muted">Plantillas: {GRUPOS[grupo]}</span>
      </div>
      <p className="font-mono text-xs text-muted break-all mb-4">{s.carpeta ? `documentos/${s.carpeta}/` : 'Carpeta aún no creada'}</p>

      {errorCarga && <Alert tone="err">No se pudieron cargar los documentos: {errorCarga}</Alert>}
      {errores.length > 0 && (
        <Alert tone="err">
          <b>La carpeta quedó incompleta.</b>
          <ul className="list-disc ml-5 mt-1">
            {errores.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Alert>
      )}

      <ul className="divide-y divide-line text-[13px]">
        {TIPOS_DOCUMENTO.map((tipo) => {
          const doc = docs.find((d) => d.tipo === tipo);
          return (
            <li key={tipo} className="py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium">
                  <span aria-hidden>{doc ? '✓ ' : '○ '}</span>
                  {ETIQUETA_DOCUMENTO[tipo]}
                </div>
                <div className="text-xs text-muted truncate">{doc ? `${doc.nombre} ${formatoBytes(doc.bytes)}` : 'Falta'}</div>
              </div>
              {doc && modo === 'supabase' && (
                <Button sm variant="ghost" onClick={() => void descargar(doc)} aria-label={`Descargar ${ETIQUETA_DOCUMENTO[tipo]}`}>
                  Descargar
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {modo === 'local' && docs.length > 0 && <p className="text-xs text-muted mt-3">Modo local: los archivos se simulan. Conecta Supabase para descargarlos.</p>}

      {faltan.length > 0 && (
        <div className="mt-4 pt-4 border-t border-line flex flex-col gap-3">
          {pideArchivo.map((tipo) => (
            <label key={tipo} className="flex flex-col gap-1.5 text-xs font-medium uppercase tracking-wide">
              Adjuntar {ETIQUETA_DOCUMENTO[tipo]}
              <Input
                type="file"
                accept=".pdf,.doc,.docx"
                className="pt-2.5 normal-case"
                onChange={(e) => setArchivos((a) => ({ ...a, [tipo]: e.target.files?.[0] ?? null }))}
              />
            </label>
          ))}
          {erroresArchivo.map((e) => (
            <span key={e} className="text-xs text-danger">
              {e}
            </span>
          ))}
          <Button disabled={!puedeCompletar || trabajando} onClick={() => void completar()}>
            {trabajando ? 'Completando…' : s.carpeta ? 'Completar carpeta' : 'Crear carpeta'}
          </Button>
        </div>
      )}
    </Card>
  );
}
