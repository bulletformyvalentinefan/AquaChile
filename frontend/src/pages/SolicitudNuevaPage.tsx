// Solicitud de evaluación — 12 campos exactos (ERS RF-SOL-01/02, DEV-04).
// Se envía como multipart con CV y descriptor reales. El analista es el de la
// sesión y la fecha la pone el servidor: no hay valores fijos.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EstadoCarga } from '../components/EstadoCarga';
import { useToast } from '../components/useToast';
import { Alert, Button, Card, Field, Input, Select, Textarea } from '../components/ui';
import { ErrorOperacion, textoError } from '../lib/acciones';
import { carpetaDestino, mesLegible, validarArchivoCV, validarSolicitud12 } from '../lib/logic';
import { useAcciones, useStore } from '../lib/useStore';
import type { NuevaSolicitud } from '../lib/types';

const estadoInicial: NuevaSolicitud = {
  reclutador: '',
  nombre: '',
  origen: '',
  familia: '',
  cargo: '',
  ubicacion: '',
  requiereRef: '',
  ceco: '',
  cv: null,
  descriptor: null,
  aspectos: '',
  referido: '',
};

export function SolicitudNuevaPage() {
  const { state, usuario } = useStore();
  const acciones = useAcciones();
  const toast = useToast();
  const navigate = useNavigate();
  const [f, setF] = useState<NuevaSolicitud>(estadoInicial);
  const [msg, setMsg] = useState('');
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const set = <K extends keyof NuevaSolicitud>(k: K, v: NuevaSolicitud[K]) => setF((p) => ({ ...p, [k]: v }));
  const [mes] = useState(() => mesLegible(new Date().toISOString()));
  const preview = carpetaDestino(usuario.nombre, mes, f.nombre.toUpperCase(), f.cargo.toUpperCase());

  function limpiar() {
    setF(estadoInicial);
    setMsg('');
    setCampos({});
    setFormKey((k) => k + 1); // vacía también los <input type="file">
  }

  function archivo(campo: 'cv' | 'descriptor', file: File | null) {
    set(campo, file);
    const error = file ? validarArchivoCV(file.name, file.size, file.type) : null;
    setCampos((c) => ({ ...c, [campo]: error ?? '' }));
  }

  async function crear() {
    if (enviando) return;
    const error = validarSolicitud12({ origen: f.origen, referido: f.referido, cv: f.cv, descriptor: f.descriptor });
    const requisitos = [f.reclutador, f.nombre, f.origen, f.familia, f.cargo, f.ubicacion, f.requiereRef, f.ceco];
    const archivoInvalido = campos.cv || campos.descriptor;
    if (error || requisitos.some((v) => !v) || archivoInvalido) {
      setMsg(error ?? archivoInvalido ?? 'Completa los campos obligatorios marcados.');
      return;
    }
    setEnviando(true);
    setMsg('');
    try {
      const creada = await acciones.crearSolicitud(f);
      toast(`Solicitud de ${creada.nombre} creada con sus documentos`);
      navigate('/bandeja');
    } catch (err) {
      if (err instanceof ErrorOperacion) setCampos(err.campos);
      setMsg(textoError(err));
    } finally {
      setEnviando(false);
    }
  }

  const errorDe = (campo: string) => campos[campo] || undefined;

  return (
    <div>
      <h2 className="text-2xl font-semibold">Nueva solicitud de evaluación</h2>
      <p className="text-muted text-sm mt-1 mb-5">Completa los 12 campos. Los marcados con * son obligatorios.</p>

      <EstadoCarga>
        <div key={formKey}>
          <Card className="mb-4">
            <h3 className="text-base font-semibold">Candidato</h3>
            <div className="grid md:grid-cols-2 gap-4 mt-3">
              <Field label="1 · Reclutador" required hint={errorDe('reclutador')}>
                <Select value={f.reclutador} onChange={(e) => set('reclutador', e.target.value)}>
                  <option value="">Seleccionar…</option>
                  {state.catalogos.reclutadores.map((r) => <option key={r}>{r}</option>)}
                </Select>
              </Field>
              <Field label="2 · Nombre candidato/a" required hint={errorDe('nombre')}>
                <Input value={f.nombre} placeholder="Ej: Felipe Andrade" onChange={(e) => set('nombre', e.target.value)} />
              </Field>
              <Field label="3 · Origen" required hint={errorDe('origen')}>
                <Select value={f.origen} onChange={(e) => set('origen', e.target.value as NuevaSolicitud['origen'])}>
                  <option value="">Seleccionar…</option>
                  <option value="EXTERNO">EXTERNO</option>
                  <option value="INTERNO">INTERNO</option>
                </Select>
              </Field>
              <Field label="12 · ¿Es referido? (solo externos)" hint={errorDe('referido')}>
                <Select value={f.referido} onChange={(e) => set('referido', e.target.value as NuevaSolicitud['referido'])} disabled={f.origen === 'INTERNO'}>
                  <option value="">Seleccionar…</option>
                  <option value="NO">NO</option>
                  <option value="SÍ">SÍ</option>
                </Select>
              </Field>
            </div>
          </Card>

          <Card className="mb-4">
            <h3 className="text-base font-semibold">Puesto</h3>
            <div className="grid md:grid-cols-2 gap-4 mt-3">
              <Field label="4 · Familia cargo (14)" required hint={errorDe('familia')}>
                <Select value={f.familia} onChange={(e) => set('familia', e.target.value)}>
                  <option value="">Seleccionar…</option>
                  {state.catalogos.familias.map((x) => <option key={x}>{x}</option>)}
                </Select>
              </Field>
              <Field label="5 · Nombre del cargo" required hint={errorDe('cargo')}>
                <Input value={f.cargo} placeholder="Ej: Operador de Máquina" onChange={(e) => set('cargo', e.target.value)} />
              </Field>
              <Field label="6 · Ubicación" required hint={errorDe('ubicacion')}>
                <Select value={f.ubicacion} onChange={(e) => set('ubicacion', e.target.value)}>
                  <option value="">Seleccionar…</option>
                  {state.catalogos.ubicaciones.map((x) => <option key={x}>{x}</option>)}
                </Select>
              </Field>
              <Field label="7 · ¿Requiere referencias?" required hint={errorDe('requiere_referencias')}>
                <Select value={f.requiereRef} onChange={(e) => set('requiereRef', e.target.value as NuevaSolicitud['requiereRef'])}>
                  <option value="">Seleccionar…</option>
                  <option value="SÍ">SÍ</option>
                  <option value="NO">NO</option>
                </Select>
              </Field>
              <Field label="8 · CECO" required hint={errorDe('ceco')}>
                <Input value={f.ceco} placeholder="Ej: 40210" onChange={(e) => set('ceco', e.target.value)} />
              </Field>
              <Field label="Carpeta destino (referencia)">
                <Input value={preview} disabled />
              </Field>
            </div>
          </Card>

          <Card className="mb-4">
            <h3 className="text-base font-semibold">Documentos</h3>
            <div className="grid md:grid-cols-2 gap-4 mt-3">
              <Field label="9 · Adjuntar CV (PDF/DOC/DOCX, máx 5MB)" required hint={errorDe('cv') ?? f.cv?.name ?? 'Ningún archivo seleccionado'}>
                <input type="file" accept=".pdf,.doc,.docx" className="border border-line rounded-md p-2 text-sm bg-paper" onChange={(e) => archivo('cv', e.target.files?.[0] ?? null)} />
              </Field>
              <Field label="10 · Adjuntar descriptor (no anónimo)" required hint={errorDe('descriptor') ?? f.descriptor?.name ?? 'Ningún archivo seleccionado'}>
                <input type="file" accept=".pdf,.doc,.docx" className="border border-line rounded-md p-2 text-sm bg-paper" onChange={(e) => archivo('descriptor', e.target.files?.[0] ?? null)} />
              </Field>
              <Field label="11 · Aspectos a indagar" className="md:col-span-2">
                <Textarea rows={2} value={f.aspectos} placeholder="funciones, confidencialidad, énfasis competencia, liderazgo…" onChange={(e) => set('aspectos', e.target.value)} />
              </Field>
            </div>
          </Card>
        </div>

        <Card>
          {msg && <Alert tone="err">{msg}</Alert>}
          <div className="flex gap-2 flex-wrap">
            <Button onClick={() => void crear()} disabled={enviando}>{enviando ? 'Guardando…' : 'Crear solicitud'}</Button>
            <Button variant="ghost" onClick={limpiar} disabled={enviando}>Limpiar</Button>
          </div>
        </Card>
      </EstadoCarga>
    </div>
  );
}
