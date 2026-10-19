// Portal público de postulación — sin auth (ERS §4.1, RF-PUB-01/02, DEV-03).
// Envía el formulario y el CV a la API; solo muestra "recibida" cuando el
// servidor confirma. Rate limit, validación de archivo y anonimización los
// aplica el servidor; aquí se valida antes para dar feedback inmediato.
import { useRef, useState } from 'react';
import { Alert, Button, Card, Field, Input, Select } from '../components/ui';
import { useSesion } from '../lib/useSesion';
import { ErrorApi } from '../lib/backend';
import { erroresDeEnvio } from '../lib/acciones';
import { FAMILIAS_14 } from '../lib/constants';
import { nuevoId } from '../lib/ids';
import { validarArchivoCV, validarPostulacion } from '../lib/logic';

export function PostularPage() {
  const { api: datos } = useSesion();
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [cargo, setCargo] = useState('');
  const [familia, setFamilia] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [archivoError, setArchivoError] = useState<string | null>('Adjunta tu CV.');
  const [errores, setErrores] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [ok, setOk] = useState(false);
  // Una clave por intento de envío: reintentar tras un error de red no
  // duplica la postulación (Idempotency-Key).
  const clave = useRef(nuevoId());

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setArchivo(file);
    setArchivoError(file ? validarArchivoCV(file.name, file.size, file.type) : 'Adjunta tu CV.');
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return; // doble clic
    if (honeypot) return; // bot: se ignora silenciosamente
    const errs = validarPostulacion({ nombre, correo, familia, consentimiento: consent, archivoError });
    if (cargo.trim().length < 3) errs.push('Cargo de interés incompleto.');
    setErrores(errs);
    if (errs.length > 0 || !archivo) return;

    setEnviando(true);
    try {
      await datos.enviarPostulacion({
        nombreCompleto: nombre.trim(),
        correo: correo.trim(),
        cargoInteres: cargo.trim(),
        familiaCargo: familia,
        consentimiento: consent,
        cv: archivo,
        idempotencyKey: clave.current,
      });
      setOk(true);
    } catch (error) {
      setErrores(erroresDeEnvio(error));
      // Un 4xx de validación es definitivo: el siguiente intento es otro envío.
      if (error instanceof ErrorApi && error.status >= 400 && error.status < 500) clave.current = nuevoId();
    } finally {
      setEnviando(false);
    }
  }

  if (ok) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center">
        <h1 className="text-2xl font-semibold">Postulación recibida</h1>
        <p className="text-muted mt-2">Tu postulación fue ingresada. El equipo de Reclutamiento y Selección la revisará. No compartimos información sobre postulaciones de terceros.</p>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto py-10 px-4">
      <div className="mb-6">
        <div className="text-base font-semibold">AquaChile</div>
        <small className="text-xs text-muted">Reclutamiento y Selección · Portal de postulación</small>
      </div>
      <h1 className="text-2xl font-semibold">Postula a una oportunidad</h1>
      <p className="text-muted text-sm mt-1 mb-5">Completa el formulario. Tratamos tus datos con confidencialidad.</p>

      {errores.length > 0 && <Alert tone="err">{errores.map((e, i) => <div key={i}>{e}</div>)}</Alert>}

      <Card>
        <form onSubmit={enviar} className="grid gap-4" noValidate>
          <Field label="Nombre completo" required>
            <Input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Camila Rojas" autoComplete="name" />
          </Field>
          <Field label="Correo" required>
            <Input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="tucorreo@dominio.cl" autoComplete="email" />
          </Field>
          <Field label="Cargo de interés" required>
            <Input value={cargo} onChange={(e) => setCargo(e.target.value)} placeholder="Ej: Operador de máquina" />
          </Field>
          <Field label="Familia de cargo" required>
            <Select value={familia} onChange={(e) => setFamilia(e.target.value)}>
              <option value="">Seleccionar…</option>
              {FAMILIAS_14.map((f) => <option key={f}>{f}</option>)}
            </Select>
          </Field>
          <Field label="CV (PDF/DOC/DOCX, máx 5MB)" required hint={archivo ? (archivoError ?? archivo.name) : 'Ningún archivo seleccionado'}>
            <input type="file" accept=".pdf,.doc,.docx" onChange={onFile} className="border border-line rounded-md p-2 text-sm bg-paper" />
          </Field>

          {/* honeypot invisible */}
          <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} name="website" className="hidden" aria-hidden />

          <label className="flex gap-2 items-start text-[13px]">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
            <span>Acepto el tratamiento de mis datos personales para el proceso de selección.</span>
          </label>

          <Button type="submit" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar postulación'}</Button>
          <p className="text-xs text-muted">Tus datos se conservan como máximo 15 días si la postulación no es gestionada.</p>
        </form>
      </Card>
    </div>
  );
}
