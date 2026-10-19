// Portal público de postulación — sin auth (ERS §4.1, RF-PUB-01/02).
// Protecciones simuladas: honeypot, validación archivo/tamaño, rate-limit y
// respuesta genérica que no revela si el correo ya postuló.
import { useState } from 'react';
import { useToast } from '../components/useToast';
import { Alert, Button, Card, Field, Input, Select } from '../components/ui';
import { FAMILIAS_14 } from '../lib/constants';
import { registrarIntento, validarArchivoCV, validarPostulacion } from '../lib/logic';

export function PostularPage() {
  const toast = useToast();
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [familia, setFamilia] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [archivoError, setArchivoError] = useState<string | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const [ok, setOk] = useState(false);
  const [intentos, setIntentos] = useState<number[]>([]);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      setArchivoError(null);
      return;
    }
    setArchivoError(validarArchivoCV(file.name, file.size, file.type));
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (honeypot) return; // bot: se ignora silenciosamente
    const rate = registrarIntento(intentos, Date.now());
    if (!rate.permitido) {
      setErrores([rate.bloqueo24h ? 'Demasiados intentos. Bloqueo temporal 24h.' : 'Máximo 5 envíos por hora.']);
      return;
    }
    setIntentos(rate.intentos);
    const errs = validarPostulacion({ nombre, correo, familia, consentimiento: consent, archivoError });
    setErrores(errs);
    if (errs.length > 0) return;
    setOk(true);
    toast('Postulación enviada. Gracias.');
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
          <Field label="CV (PDF/DOC, máx 5MB)" required hint={archivoError ?? 'Ningún archivo seleccionado'}>
            <input type="file" accept=".pdf,.doc,.docx" onChange={onFile} className="border border-line rounded-md p-2 text-sm bg-paper" />
          </Field>

          {/* honeypot invisible */}
          <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} name="website" className="hidden" aria-hidden />

          <label className="flex gap-2 items-start text-[13px]">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
            <span>Acepto el tratamiento de mis datos personales para el proceso de selección.</span>
          </label>

          <Button type="submit">Enviar postulación</Button>
          <p className="text-xs text-muted">Protegido con rate-limit (5/hora), honeypot y validación de archivo. Retención máxima 15 días sin gestión.</p>
        </form>
      </Card>
    </div>
  );
}
