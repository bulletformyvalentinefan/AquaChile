// Sección "Evaluación" dentro del detalle de una solicitud (RF09).
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ErrorApi, mensajeError } from '../api/cliente';
import { apiEvaluaciones } from '../api/evaluaciones';
import { apiS1 } from '../api/s1';
import { puede, useSesion } from '../context/SesionContext';
import { ESTADOS_EVALUACION, RESULTADOS_EVALUACION } from '../lib/catalogos';
import type { CompetenciaEvaluacion, FormularioEvaluacion, Solicitud } from '../lib/types';
import { useCarga } from '../lib/useCarga';
import { hoyIso, validarEvaluacion, type Errores } from '../lib/validaciones';
import { Alert, Button, Card, CardTitle, Chip, Dato, Empty, Field, Input, Select, Textarea, toneEstado } from './ui';

const VACIO: FormularioEvaluacion = { fechaEvaluacion: '', resultado: '', observaciones: '', competencias: [], estado: 'Borrador' };

export function EvaluacionSeccion({ solicitud, onCambio }: { solicitud: Solicitud; onCambio?: () => void | Promise<void> }) {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const puedeEditar = puede(rol, 'editarEvaluacion');
  const { datos, cargando, error, recargar } = useCarga(() => apiEvaluaciones.listarPorSolicitud(solicitud.id), [solicitud.id]);
  const evaluacion = datos?.[0] ?? null;
  const { datos: perfiles } = useCarga(() => apiS1.perfiles.listar(), []);
  const perfil = perfiles
    ?.filter((p) => p.cargo === solicitud.cargo && p.familia === solicitud.familia && p.estado === 'aprobado')
    .sort((a, b) => b.version - a.version)[0] ?? null;

  const [form, setForm] = useState<FormularioEvaluacion>({ ...VACIO, fechaEvaluacion: hoyIso() });
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [erroresServidor, setErroresServidor] = useState<Errores<FormularioEvaluacion>>({});
  const enCurso = useRef(false);

  useEffect(() => {
    setGuardado(false);
  }, [solicitud.id]);

  useEffect(() => {
    setForm(
      evaluacion
        ? {
            fechaEvaluacion: evaluacion.fechaEvaluacion,
            resultado: evaluacion.resultado,
            observaciones: evaluacion.observaciones,
            competencias: evaluacion.competencias ?? [],
            estado: evaluacion.estado,
          }
        : {
            ...VACIO,
            fechaEvaluacion: hoyIso(),
            competencias: (perfil?.competencias ?? []).map((competencia) => ({
              competencia,
              nota: 0,
              evidencia: '',
            })),
          },
    );
    setIntentado(false);
    setErrorServidor(null);
    setErroresServidor({});
  }, [evaluacion?.id, evaluacion?.actualizadoEn, perfil?.id]);

  const errores = { ...erroresServidor, ...(intentado ? validarEvaluacion(form) : {}) };
  const set = <K extends keyof FormularioEvaluacion>(k: K, v: FormularioEvaluacion[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setGuardado(false);
    setErroresServidor((e) => ({ ...e, [k]: undefined }));
  };
  const aria = (k: keyof FormularioEvaluacion) => ({
    id: k,
    'aria-invalid': Boolean(errores[k]),
    'aria-describedby': errores[k] ? `${k}-error` : undefined,
  });

  const cambiarCompetencia = (indice: number, cambios: Partial<CompetenciaEvaluacion>) => {
    setForm((f) => ({
      ...f,
      competencias: f.competencias.map((c, i) => (i === indice ? { ...c, ...cambios } : c)),
    }));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (enCurso.current) return;
    setIntentado(true);
    if (Object.keys(validarEvaluacion(form)).length) return;
    const competencias = form.competencias.filter((c) => c.nota > 0);
    if (form.estado === 'Completada' && form.competencias.length > 0 && competencias.length !== form.competencias.length) {
      setErrorServidor('Completa la nota de todas las competencias antes de cerrar la evaluación.');
      return;
    }
    enCurso.current = true;
    setEnviando(true);
    setGuardado(false);
    setErrorServidor(null);
    try {
      const datos = { ...form, competencias };
      if (evaluacion) await apiEvaluaciones.actualizar(evaluacion.id, datos);
      else await apiEvaluaciones.crear({ ...datos, solicitudId: solicitud.id });
      await recargar();
      await onCambio?.();
      setGuardado(true);
    } catch (err) {
      setErrorServidor(mensajeError(err));
      if (err instanceof ErrorApi) setErroresServidor(err.campos);
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  }

  const procesoCerrado = solicitud.estado === 'Finalizada';
  const puedeRegistrar = puedeEditar && !procesoCerrado && !evaluacion && solicitud.estado === 'En proceso';
  const mostrarFormulario = puedeEditar && !procesoCerrado && (Boolean(evaluacion) || puedeRegistrar);

  return (
    <Card>
      <CardTitle
        title="Evaluación"
        description="Registro profesional del resultado y su estado."
        actions={evaluacion && <Chip solid={evaluacion.estado === 'Completada'} tone={toneEstado(evaluacion.estado)}>{evaluacion.estado}</Chip>}
      />

      {cargando && <Empty>Cargando…</Empty>}
      {error && <Alert tone="err">{error}</Alert>}

      {!cargando && !error && !evaluacion && !mostrarFormulario && (
        <Empty>
          {solicitud.estado === 'Pendiente'
            ? 'La evaluación estará disponible cuando la solicitud esté En proceso.'
            : !solicitud.responsableId
              ? 'Asigna un responsable en Gestión para habilitar la evaluación.'
              : `El evaluador asignado (${solicitud.responsableNombre ?? 'sin nombre'}) aún no registra la evaluación.`}
        </Empty>
      )}

      {evaluacion && (
        <dl className="grid gap-4 sm:grid-cols-2 text-[13px] mb-5">
          <Dato label="Fecha">{evaluacion.fechaEvaluacion}</Dato>
          <Dato label="Resultado">{evaluacion.resultado}</Dato>
          <Dato label="Observaciones" className="sm:col-span-2">
            {evaluacion.observaciones}
          </Dato>
        </dl>
      )}

      {evaluacion && evaluacion.competencias.length > 0 && (
        <div className="mb-5 overflow-x-auto">
          <h3 className="mb-2 text-[12px] font-semibold text-ink">Scorecard por competencias</h3>
          <table className="w-full text-[12px]">
            <thead className="text-left text-[11px] text-muted">
              <tr className="border-b border-line">
                <th className="py-2 font-medium">Competencia</th>
                <th className="py-2 font-medium">Nota</th>
                <th className="py-2 font-medium">Evidencia</th>
              </tr>
            </thead>
            <tbody>
              {evaluacion.competencias.map((c) => (
                <tr key={c.competencia} className="border-b border-line last:border-0">
                  <td className="py-2">{c.competencia}</td>
                  <td className="py-2 tabular-nums">{c.nota}/5</td>
                  <td className="py-2 text-muted">{c.evidencia || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {mostrarFormulario && (
        <>
          {errorServidor && <Alert tone="err">{errorServidor}</Alert>}
          {guardado && (
            <p role="status" className="mb-3 inline-flex items-center gap-1.5 text-[12px] text-muted">
              <span className="material-symbols-rounded text-[15px]" aria-hidden>check_circle</span>
              Evaluación guardada.
            </p>
          )}
          <form noValidate onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2 pt-4 border-t border-line">
            <Field label="Fecha De Evaluación" htmlFor="fechaEvaluacion" required error={errores.fechaEvaluacion}>
              <Input {...aria('fechaEvaluacion')} type="date" value={form.fechaEvaluacion} onChange={(e) => set('fechaEvaluacion', e.target.value)} />
            </Field>

            <Field label="Resultado" htmlFor="resultado" required error={errores.resultado}>
              <Select {...aria('resultado')} value={form.resultado} onChange={(e) => set('resultado', e.target.value as FormularioEvaluacion['resultado'])}>
                <option value="">Selecciona…</option>
                {RESULTADOS_EVALUACION.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </Select>
            </Field>

            <Field label="Estado" htmlFor="estado" required error={errores.estado}>
              <Select {...aria('estado')} value={form.estado} onChange={(e) => set('estado', e.target.value as FormularioEvaluacion['estado'])}>
                {ESTADOS_EVALUACION.map((e) => (
                  <option key={e}>{e}</option>
                ))}
              </Select>
            </Field>

            <Field label="Observaciones" htmlFor="observaciones" error={errores.observaciones} className="md:col-span-2">
              <Textarea {...aria('observaciones')} rows={3} value={form.observaciones} onChange={(e) => set('observaciones', e.target.value)} />
            </Field>

            <div className="md:col-span-2 border-t border-line pt-4">
              <h3 className="text-[13px] font-semibold text-ink">Scorecard por competencias</h3>
              <p className="mt-1 text-[11px] text-muted">
                {perfil ? `Pauta del perfil ${solicitud.cargo} (v${perfil.version}).` : 'El cargo no tiene competencias en su perfil aprobado.'}
              </p>
              {form.competencias.length ? (
                <div className="mt-3 space-y-3">
                  {form.competencias.map((c, i) => (
                    <div key={c.competencia} className="grid gap-2 rounded-lg border border-line bg-surface p-3 md:grid-cols-[1fr_90px]">
                      <div>
                        <p className="text-[13px] font-medium text-ink">{c.competencia}</p>
                        <Textarea
                          aria-label={`Evidencia de ${c.competencia}`}
                          rows={2}
                          value={c.evidencia}
                          onChange={(e) => cambiarCompetencia(i, { evidencia: e.target.value })}
                          placeholder="Evidencia observada en la entrevista"
                        />
                      </div>
                      <label className="text-[11px] text-muted">
                        Nota
                        <Select
                          aria-label={`Nota de ${c.competencia}`}
                          value={c.nota || ''}
                          onChange={(e) => cambiarCompetencia(i, { nota: Number(e.target.value) })}
                        >
                          <option value="">—</option>
                          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                        </Select>
                      </label>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-[12px] text-muted">Sin competencias configuradas.</p>
              )}
            </div>

            <div className="md:col-span-2 flex justify-end">
              <Button type="submit" disabled={enviando}>
                {enviando ? 'Guardando…' : evaluacion ? 'Guardar Evaluación' : 'Registrar Evaluación'}
              </Button>
            </div>
          </form>
        </>
      )}

      {procesoCerrado && evaluacion && (
        <p className="text-xs text-muted">El proceso está cerrado; la evaluación es solo lectura.</p>
      )}
      {!procesoCerrado && !puedeEditar && evaluacion && (
        <p className="text-xs text-muted">Solo un evaluador o administrador puede modificar la evaluación.</p>
      )}
    </Card>
  );
}
