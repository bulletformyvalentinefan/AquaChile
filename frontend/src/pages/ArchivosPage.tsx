// Archivos: navegación responsable/mes/postulante con documentos reales.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiDocumentos } from '../api/documentos';
import { apiSolicitudes } from '../api/solicitudes';
import { Alert, Button, Card, Chip, Empty, Select, Textarea } from '../components/ui';
import { aExpedientes, type Expediente } from '../lib/expedientes';
import { TIPOS_DOCUMENTO, type Documento, type TipoDocumento } from '../lib/types';
import { useCarga } from '../lib/useCarga';

type Carpeta = { id: string; label: string; tipo: 'responsable' | 'mes' | 'postulante' };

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
          <div className="flex gap-0.5 items-center text-[13px] mb-4 flex-wrap">
            {migas.map((m, i) => (
              <span key={i} className="flex items-center gap-0.5">
                {i > 0 && <span className="text-muted2">›</span>}
                <button
