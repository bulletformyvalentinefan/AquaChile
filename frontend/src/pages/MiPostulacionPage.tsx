import { useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiPortal } from '../api/portal';
import { PublicLayout } from '../components/PublicLayout';
import { Alert, Button, Card, Chip, Empty, Field, Select, Textarea, toneEstado } from '../components/ui';
import { useCarga } from '../lib/useCarga';

export function MiPostulacionPage() {
  const { token = '' } = useParams();
  const { datos, cargando, error, recargar } = useCarga(() => apiPortal.miPostulacion(token), [token]);
  const [tipo, setTipo] = useState<'acceso' | 'rectificacion' | 'supresion'>('acceso');
  const [detalle, setDetalle] = useState('');
  const [aviso, setAviso] = useState('');
  const [errorForm, setErrorForm] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function pedirDerecho(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErrorForm('');
    try {
      await apiPortal.pedirDerecho(token, tipo, detalle);
      setAviso('Solicitud registrada. El equipo la revisará.');
      setDetalle('');
      await recargar();
    } catch (err) {
      setErrorForm(mensajeError(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <PublicLayout>
      <section className="mx-auto max-w-[860px] px-5 py-16 lg:py-24">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Mi postulación</p>
        {cargando ? <Empty>Cargando…</Empty> : error || !datos ? (
          <Alert look="public" tone="err">El enlace no es válido o expiró.</Alert>
        ) : (
          <>
            <h1 className="mt-4 font-display text-[clamp(2.6rem,5vw,4rem)] leading-[0.98] tracking-[-0.04em]">{datos.postulacion.nombre}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Chip look="public">{datos.postulacion.cargo}</Chip>
              <Chip look="public" tone={toneEstado(datos.postulacion.estado)}>{datos.postulacion.estado}</Chip>
            </div>
            <p className="mt-5 text-[15px] leading-relaxed text-bark">
              {datos.postulacion.estado === 'Pendiente' && 'Tu postulación está en revisión.'}
              {datos.postulacion.estado === 'Aceptada' && 'Tu postulación fue aceptada y el equipo continuará el proceso.'}
              {datos.postulacion.estado === 'Rechazada' && `En esta ocasión no continuaremos con el proceso.${datos.postulacion.motivoRechazo ? ` Motivo: ${datos.postulacion.motivoRechazo}` : ''}`}
            </p>

            <Card look="public" className="mt-8">
              <h2 className="font-display text-[24px]">Tus derechos</h2>
              <p className="mt-2 text-[13px] text-bark">Puedes solicitar acceso, rectificación o supresión de tus datos.</p>
              {aviso && <Alert look="public" tone="info">{aviso}</Alert>}
              {errorForm && <Alert look="public" tone="err">{errorForm}</Alert>}
              <form onSubmit={pedirDerecho} className="mt-4 grid gap-3">
                <Field look="public" label="Tipo de solicitud" htmlFor="derecho-tipo">
                  <Select look="public" id="derecho-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
                    <option value="acceso">Acceso a mis datos</option>
                    <option value="rectificacion">Rectificación</option>
                    <option value="supresion">Supresión</option>
                  </Select>
                </Field>
                <Field look="public" label="Detalle" htmlFor="derecho-detalle">
                  <Textarea look="public" id="derecho-detalle" rows={3} value={detalle} onChange={(e) => setDetalle(e.target.value)} />
                </Field>
                <Button look="public" type="submit" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar solicitud'}</Button>
              </form>
              {datos.derechos.length > 0 && (
                <div className="mt-5 space-y-2 text-[13px]">
                  {datos.derechos.map((d) => <p key={d.id}>{d.tipo} · {d.estado}</p>)}
                </div>
              )}
            </Card>
          </>
        )}
      </section>
    </PublicLayout>
  );
}
