// Solicitud de evaluación — 12 campos exactos (ERS RF-SOL-01/02).
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/useToast';
import { Button, Card, Field, Input, Select, Textarea } from '../components/ui';
import { ANALISTAS, FAMILIAS_14, RECLUTADORES_5, UBICACIONES } from '../lib/constants';
import { nuevoId } from '../lib/ids';
import { canEdit, carpetaDestino, validarSolicitud12 } from '../lib/logic';
import { usaFixtures } from '../lib/api';
import { useStore } from '../lib/useStore';
import { hoyCL } from '../lib/ui';
import type { Origen, Solicitud } from '../lib/types';

const estadoInicial = {
  reclutador: '',
  nombre: '',
  origen: '' as Origen | '',
  familia: '',
  cargo: '',
  ubicacion: '',
  requiereRef: '' as 'SÍ' | 'NO' | '',
  ceco: '',
  cv: '',
  descriptor: '',
  aspectos: '',
  referido: '' as 'SÍ' | 'NO' | '',
};

export function SolicitudNuevaPage() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const [f, setF] = useState(estadoInicial);
  const [msg, setMsg] = useState('');
  const editable = usaFixtures && canEdit(state.rol);

  const analista = state.rol === 'analista' ? ANALISTAS[0] : ANALISTAS[0];
  const set = (k: keyof typeof estadoInicial, v: string) => setF((p) => ({ ...p, [k]: v }));

  const preview = carpetaDestino(analista, 'septiembre', f.nombre.toUpperCase(), f.cargo.toUpperCase());

  function limpiar() {
    setF(estadoInicial);
    setMsg('');
  }

  function crear() {
    if (!editable) { setMsg('Creación no disponible: se requiere permiso de edición y la integración de escritura y documentos.'); return; }
    const error = validarSolicitud12({ origen: f.origen, referido: f.referido, cv: f.cv, descriptor: f.descriptor });
    if (error) {
      setMsg(error);
      toast(error);
      return;
    }
    const requisitos = [f.reclutador, f.nombre, f.origen, f.familia, f.cargo, f.ubicacion, f.requiereRef, f.ceco];
    if (requisitos.some((v) => !v)) {
      setMsg('Completa los campos obligatorios marcados.');
      toast('Faltan campos obligatorios');
      return;
    }
    const nueva: Solicitud = {
      id: nuevoId(),
      nombre: f.nombre.toUpperCase(),
      reclutador: f.reclutador,
      analista,
      origen: f.origen as Origen,
      familia: f.familia,
      cargo: f.cargo.toUpperCase(),
      ubicacion: f.ubicacion,
      requiereRef: f.requiereRef as 'SÍ' | 'NO',
      ceco: f.ceco,
      cv: f.cv,
      descriptor: f.descriptor,
      aspectos: f.aspectos.toUpperCase(),
      referido: f.referido,
      mes: 'septiembre',
      fechaSol: hoyCL(),
      fechaEntrev: '',
      fechaEnvio: '',
      categoria: '',
      ajuste: '',
      estado: 'Evaluación Recibida',
      notas: '',
      scores: [3, 3, 3, 3, 3],
      evidencia: '',
      sintesis: '',
      fortalezas: '',
      brechas: '',
    };
    dispatch({ type: 'ADD_SOLICITUD', solicitud: nueva });
    dispatch({ type: 'NOTIF', texto: `Nueva solicitud: ${nueva.nombre} — ${nueva.cargo}`, para: 'evaluador' });
    toast('Demo: expediente y notificación simulados; no se crearon carpetas ni se enviaron correos.');
    navigate('/bandeja');
  }

  return (
    <div>
      <h2 className="text-2xl font-semibold">Nueva solicitud de evaluación</h2>
      <p className="text-muted text-sm mt-1 mb-5">Completa los 12 campos. Los marcados con * son obligatorios.</p>
      <p role="status" className="text-sm mb-4">{usaFixtures ? 'Demo: creación simulada, sin carga real de documentos, carpetas ni correo.' : 'Creación no disponible: integración de escritura y carga de documentos pendiente.'}</p>

      <Card className="mb-4">
        <h3 className="text-base font-semibold">Candidato</h3>
        <div className="grid md:grid-cols-2 gap-4 mt-3">
          <Field label="1 · Reclutador" required>
            <Select value={f.reclutador} onChange={(e) => set('reclutador', e.target.value)}>
              <option value="">Seleccionar…</option>
              {RECLUTADORES_5.map((r) => <option key={r}>{r}</option>)}
            </Select>
          </Field>
          <Field label="2 · Nombre candidato/a" required>
            <Input value={f.nombre} placeholder="Ej: Felipe Andrade" onChange={(e) => set('nombre', e.target.value)} />
          </Field>
          <Field label="3 · Origen" required>
            <Select value={f.origen} onChange={(e) => set('origen', e.target.value)}>
              <option value="">Seleccionar…</option>
              <option value="EXTERNO">EXTERNO</option>
              <option value="INTERNO">INTERNO</option>
            </Select>
          </Field>
          <Field label="12 · ¿Es referido? (solo externos)">
            <Select value={f.referido} onChange={(e) => set('referido', e.target.value)} disabled={f.origen === 'INTERNO'}>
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
          <Field label="4 · Familia cargo (14)" required>
            <Select value={f.familia} onChange={(e) => set('familia', e.target.value)}>
              <option value="">Seleccionar…</option>
              {FAMILIAS_14.map((x) => <option key={x}>{x}</option>)}
            </Select>
          </Field>
          <Field label="5 · Nombre del cargo" required>
            <Input value={f.cargo} placeholder="Ej: Operador de Máquina" onChange={(e) => set('cargo', e.target.value)} />
          </Field>
          <Field label="6 · Ubicación" required>
            <Select value={f.ubicacion} onChange={(e) => set('ubicacion', e.target.value)}>
              <option value="">Seleccionar…</option>
              {UBICACIONES.map((x) => <option key={x}>{x}</option>)}
            </Select>
          </Field>
          <Field label="7 · ¿Requiere referencias?" required>
            <Select value={f.requiereRef} onChange={(e) => set('requiereRef', e.target.value)}>
              <option value="">Seleccionar…</option>
              <option value="SÍ">SÍ</option>
              <option value="NO">NO</option>
            </Select>
          </Field>
          <Field label="8 · CECO" required>
            <Input value={f.ceco} placeholder="Ej: 40210" onChange={(e) => set('ceco', e.target.value)} />
          </Field>
          <Field label="Vista previa de carpeta (no se crea)">
            <Input value={preview} disabled />
          </Field>
        </div>
      </Card>

      <Card className="mb-4">
        <h3 className="text-base font-semibold">Documentos</h3>
        <div className="grid md:grid-cols-2 gap-4 mt-3">
          <Field label="9 · Adjuntar CV (pdf)" required hint={f.cv || 'Ningún archivo seleccionado'}>
            <input type="file" accept=".pdf,.doc,.docx" className="border border-line rounded-md p-2 text-sm bg-paper" onChange={(e) => set('cv', e.target.files?.[0]?.name ?? '')} />
          </Field>
          <Field label="10 · Adjuntar descriptor (no anónimo)" required hint={f.descriptor || 'Ningún archivo seleccionado'}>
            <input type="file" accept=".pdf,.doc,.docx" className="border border-line rounded-md p-2 text-sm bg-paper" onChange={(e) => set('descriptor', e.target.files?.[0]?.name ?? '')} />
          </Field>
          <Field label="11 · Aspectos a indagar" className="md:col-span-2">
            <Textarea rows={2} value={f.aspectos} placeholder="funciones, confidencialidad, énfasis competencia, liderazgo…" onChange={(e) => set('aspectos', e.target.value)} />
          </Field>
        </div>
      </Card>

      <Card>
        <div className="flex gap-2 flex-wrap">
          <Button disabled={!editable} onClick={crear}>{usaFixtures ? 'Simular creación de expediente' : 'Crear expediente (pendiente)'}</Button>
          <Button variant="ghost" onClick={limpiar}>Limpiar</Button>
        </div>
        {msg && <p className="text-muted text-sm mt-2.5">{msg}</p>}
      </Card>
    </div>
  );
}
