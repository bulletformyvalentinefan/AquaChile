// Sección "Evaluación" dentro del detalle de una solicitud (RF09).
import { useEffect, useState, type FormEvent } from 'react';
import { ErrorApi, mensajeError } from '../api/cliente';
import { apiEvaluaciones } from '../api/evaluaciones';
import { puede, useSesion } from '../context/SesionContext';
import { ESTADOS_EVALUACION, RESULTADOS_EVALUACION } from '../lib/catalogos';
import type { FormularioEvaluacion, Solicitud } from '../lib/types';
import { useCarga } from '../lib/useCarga';
import { hoyIso, validarEvaluacion, type Errores } from '../lib/validaciones';
import { Alert, Button, Card, CardTitle, Chip, Dato, Empty, Field, Input, Select, Textarea, toneEstado } from './ui';

const VACIO: FormularioEvaluacion = { fechaEvaluacion: '', resultado: '', observaciones: '', estado: 'Borrador' };

export function EvaluacionSeccion({ solicitud, onCambio }: { solicitud: Solicitud; onCambio?: () => void }) {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const puedeEditar = puede(rol, 'editarEvaluacion');
  const { datos, cargando, error, recargar } = useCarga(() => apiEvaluaciones.listarPorSolicitud(solicitud.id), [solicitud.id]);
  const evaluacion = datos?.[0] ?? null;

  const [form, setForm] = useState<FormularioEvaluacion>({ ...VACIO, fechaEvaluacion: hoyIso() });
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [erroresServidor, setErroresServidor] = useState<Errores<FormularioEvaluacion>>({});

  useEffect(() => {
    setForm(
      evaluacion
        ? {
            fechaEvaluacion: evaluacion.fechaEvaluacion,
            resultado: evaluacion.resultado,
            observaciones: evaluacion.observaciones,
            estado: evaluacion.estado,
          }
        : { ...VACIO, fechaEvaluacion: hoyIso() },
    );
    setIntentado(false);
    setErrorServidor(null);
    setErroresServidor({});
  }, [evaluacion?.id, evaluacion?.actualizadoEn]);

  const errores = { ...erroresServidor, ...(intentado ? validarEvaluacion(form) : {}) };
  const set = <K extends keyof FormularioEvaluacion>(k: K, v: FormularioEvaluacion[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErroresServidor((e) => ({ ...e, [k]: undefined }));
  };
  const aria = (k: keyof FormularioEvaluacion) => ({
    id: k,
    'aria-invalid': Boolean(errores[k]),
    'aria-describedby': errores[k] ? `${k}-error` : undefined,
  });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setIntentado(true);
    if (Object.keys(validarEvaluacion(form)).length) return;
    setEnviando(true);
    setErrorServidor(null);
    try {
      if (evaluacion) await apiEvaluaciones.actualizar(evaluacion.id, form);
      else await apiEvaluaciones.crear({ ...form, solicitudId: solicitud.id });
      await recargar();
      onCambio?.();
    } catch (err) {
      setErrorServidor(mensajeError(err));
      if (err instanceof ErrorApi) setErroresServidor(err.campos);
    } finally {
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

      {mostrarFormulario && (
        <>
          {errorServidor && <Alert tone="err">{errorServidor}</Alert>}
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
