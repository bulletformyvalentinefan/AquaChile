// Triaje del Analista: acepta/rechaza postulaciones públicas (ERS §4.2, RF-TRI-01/02/03).
import { useState } from 'react';
import { useToast } from '../components/useToast';
import { Alert, Button, Card, Chip, Empty, Select } from '../components/ui';
import { MOTIVOS_RECHAZO } from '../lib/constants';
import { useStore } from '../lib/useStore';
import { usaFixtures } from '../lib/api';
import type { PostulacionPublica } from '../lib/types';
import { nuevoId } from '../lib/ids';

export function TriajePage() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const pendientes = state.postulaciones.filter((p) => p.estado === 'PENDIENTE');
  const editable = usaFixtures && (state.rol === 'analista' || state.rol === 'admin');

  function aceptar(p: PostulacionPublica) {
    if (!usaFixtures) { toast('Triaje no disponible: integración de escritura pendiente.'); return; }
    if (!editable) return;
    dispatch({ type: 'ACEPTAR_POSTULACION', id: p.id, solicitudId: nuevoId(), fecha: new Date().toISOString() });
    toast('Demo: aceptación y creación de solicitud simuladas');
  }

  function rechazar(p: PostulacionPublica) {
    if (!usaFixtures) { toast('Triaje no disponible: integración de escritura pendiente.'); return; }
    if (!editable) return;
    const motivo = motivos[String(p.id)] ?? '';
    if (!motivo) {
      toast('Selecciona un motivo de rechazo');
      return;
    }
    dispatch({ type: 'TRIAR', id: p.id, accion: 'RECHAZADA', motivo });
    toast('Demo: rechazo simulado con motivo');
  }

  return (
    <div>
      <h2 className="text-2xl font-semibold">Triaje de postulaciones ({pendientes.length})</h2>
      <p className="text-muted text-sm mt-1 mb-5">Solo lo aceptado se convierte en solicitud de evaluación. Alerta SLA si supera 2 días sin decidir.</p>

      <Alert tone="info">{usaFixtures ? 'Demo: decisiones y notificaciones simuladas, sin correo ni persistencia real.' : 'Solo lectura: aceptar y rechazar están pendientes de integración de escritura.'}</Alert>

      {pendientes.length === 0 && <Card><Empty>No hay postulaciones pendientes.</Empty></Card>}
      <div className="grid gap-4">
        {pendientes.map((p) => (
          <Card key={p.id}>
            <div className="flex justify-between gap-4 flex-wrap">
              <div>
                <b className="text-base">{p.nombreCompleto}</b>
                <div className="text-xs text-muted mt-1">Postuló {new Date(p.createdAt).toLocaleDateString('es-CL')} · vence {new Date(p.expiresAt).toLocaleDateString('es-CL')}</div>
                <div className="flex gap-1.5 mt-2 flex-wrap">
                  <Chip>{p.familiaCargo}</Chip>
                  <Chip>{p.cargoInteres}</Chip>
                  <Chip solid>PENDIENTE</Chip>
                </div>
              </div>
              <div className="flex items-end gap-2 flex-wrap">
                <Select value={motivos[String(p.id)] ?? ''} onChange={(e) => setMotivos((m) => ({ ...m, [String(p.id)]: e.target.value }))} className="!h-9 !w-auto">
                  <option value="">Motivo de rechazo…</option>
                  {MOTIVOS_RECHAZO.map((m) => <option key={m}>{m}</option>)}
                </Select>
                <Button disabled={!editable} variant="ghost" sm onClick={() => rechazar(p)}>Rechazar</Button>
                <Button disabled={!editable} sm onClick={() => aceptar(p)}>Aceptar</Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
