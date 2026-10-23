// Portal público de postulación — sin auth (ERS §4.1, RF-PUB-01/02).
// Protecciones simuladas: honeypot, validación archivo/tamaño, rate-limit y
// respuesta genérica que no revela si el correo ya postuló.
import { useRef, useState } from 'react';
import { useToast } from '../components/useToast';
import { Alert, Button, Card, Field, Input, Select } from '../components/ui';
import { FAMILIAS_14 } from '../lib/constants';
import { usaFixtures } from '../lib/api';
import { registrarIntento, validarArchivoCV, validarPostulacion } from '../lib/logic';

export function PostularPage() {
  const toast = useToast();
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [familia, setFamilia] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [archivoError, setArchivoError] = useState<string | null>(null);
  const [cv, setCV] = useState<File | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const [ok, setOk] = useState(false);
  const limite = useRef({ intentos: [] as number[], bloqueadoHasta: 0 });

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setCV(file ?? null);
    if (!file) {
      setArchivoError(null);
      return;
    }
    setArchivoError(validarArchivoCV(file.name, file.size, file.type));
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!usaFixtures) { setErrores(['Envío temporalmente no disponible. La recepción de documentos está pendiente de habilitación.']); return; }
    if (honeypot) return; // bot: se ignora silenciosamente
    const rate = registrarIntento(limite.current.intentos, Date.now(), limite.current.bloqueadoHasta);
    // El ref conserva cada submit aunque React aun no haya vuelto a pintar.
    limite.current = { intentos: rate.intentos, bloqueadoHasta: rate.bloqueadoHasta };
    if (!rate.permitido) {
      setErrores([rate.bloqueo24h ? 'Demo: demasiados intentos. Bloqueo local de 24h en esta sesion.' : 'Demo: maximo 5 intentos por hora.']);
      return;
    }
    const errs = validarPostulacion({ nombre, correo, familia, consentimiento: consent, archivoError });
    if (!cv) errs.push('Adjunta tu CV para continuar.');
    setErrores(errs);
    if (errs.length > 0) return;
    setOk(true);
    toast('Demo: postulación simulada, no enviada.');
  }

  if (ok) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center">
        <h1 className="text-2xl font-semibold">Demo: postulación simulada</h1>
        <p className="text-muted mt-2">No se enviaron datos ni se almacenó tu CV. Esta simulación no ingresa una postulación al proceso de selección.</p>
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
      <Alert tone="info">{usaFixtures ? 'Demo: envío simulado. No se guardan ni envían tus datos o documentos.' : 'Envío temporalmente no disponible. La recepción de documentos está pendiente de habilitación.'}</Alert>

      {errores.length > 0 && <Alert tone="err">{errores.map((e, i) => <div key={i}>{e}</div>)}</Alert>}

      <Card>
        <form onSubmit={enviar} className="grid gap-4">
          <Field label="Nombre completo" required>
            <Input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Camila Rojas" />
          </Field>
          <Field label="Correo" required>
            <Input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="tucorreo@dominio.cl" />
          </Field>
          <Field label="Familia de cargo" required>
            <Select value={familia} onChange={(e) => setFamilia(e.target.value)}>
              <option value="">Seleccionar…</option>
              {FAMILIAS_14.map((f) => <option key={f}>{f}</option>)}
            </Select>
          </Field>
          <Field label="CV (PDF/DOC, máx 5MB)" required hint={archivoError ?? cv?.name ?? 'Ningún archivo seleccionado'}>
            <input type="file" accept=".pdf,.doc,.docx" onChange={onFile} className="border border-line rounded-md p-2 text-sm bg-paper" />
          </Field>

          {/* honeypot invisible */}
          <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} name="website" className="hidden" aria-hidden />

          <label className="flex gap-2 items-start text-[13px]">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
            <span>Acepto el tratamiento de mis datos personales para el proceso de selección.</span>
          </label>

          <Button type="submit" disabled={!usaFixtures}>{usaFixtures ? 'Simular postulación' : 'Envío no disponible'}</Button>
          {usaFixtures && <p className="text-xs text-muted">Demo: validación local de archivo y límite de intentos en esta sesión; no son protecciones de un servicio real.</p>}
        </form>
      </Card>
    </div>
  );
}
