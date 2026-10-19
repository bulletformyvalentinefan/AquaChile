// Triaje del Analista: acepta/rechaza postulaciones públicas (ERS §4.2,
// RF-TRI-01/02/03, DEV-05). Cada decisión es una operación transaccional en
// el servidor; la tarjeta desaparece solo cuando el servidor la confirma.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EstadoCarga } from '../components/EstadoCarga';
import { useToast } from '../components/useToast';
import { Alert, Button, Card, Chip, Empty, Select } from '../components/ui';
import { textoError } from '../lib/acciones';
import { useAcciones, useStore } from '../lib/useStore';
import type { PostulacionPublica } from '../lib/types';

export function TriajePage() {
  const { state } = useStore();
  const acciones = useAcciones();
  const toast = useToast();
  const navigate = useNavigate();
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState('');
  const pendientes = state.postulaciones.filter((p) => p.estado === 'PENDIENTE');

  async function decidir(p: PostulacionPublica, accion: 'aceptar' | 'rechazar') {
    if (ocupado) return;
    setOcupado(p.id);
    setError('');
    try {
      if (accion === 'aceptar') {
        const solicitud = await acciones.aceptarPostulacion(p.id);
        toast(`Aceptada: se creó la solicitud de ${solicitud.nombre}`);
      } else {
        await acciones.rechazarPostulacion(p.id, motivos[p.id] ?? '');
        toast('Rechazada con motivo registrado');
      }
    } catch (err) {
      setError(`${p.nombreCompleto}: ${textoError(err)}`);
    } finally {
      setOcupado(null);
    }
  }

  return (
    <div>
      <div className="flex justify-between items-end gap-3 flex-wrap">
        <div>
          <h2 className="text-2xl font-semibold">Triaje de postulaciones ({pendientes.length})</h2>
          <p className="text-muted text-sm mt-1 mb-5">Solo lo aceptado se convierte en solicitud de evaluación. Se marca SLA vencido tras 2 días sin decidir.</p>
        </div>
        <Button variant="ghost" sm onClick={() => navigate('/bandeja')}>Ver bandeja</Button>
      </div>

      {error && <Alert tone="err">{error}</Alert>}

      <EstadoCarga>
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
                    {p.slaVencido && <Chip className="!border-red-400 !text-red-700">SLA vencido</Chip>}
                  </div>
                </div>
                <div className="flex items-end gap-2 flex-wrap">
                  <Select
                    aria-label={`Motivo de rechazo de ${p.nombreCompleto}`}
                    value={motivos[p.id] ?? ''}
                    onChange={(e) => setMotivos((m) => ({ ...m, [p.id]: e.target.value }))}
                    className="!h-9 !w-auto"
                  >
                    <option value="">Motivo de rechazo…</option>
                    {state.catalogos.motivos.map((m) => <option key={m}>{m}</option>)}
                  </Select>
                  <Button variant="ghost" sm disabled={ocupado !== null || !motivos[p.id]} onClick={() => void decidir(p, 'rechazar')}>
                    Rechazar
                  </Button>
                  <Button sm disabled={ocupado !== null} onClick={() => void decidir(p, 'aceptar')}>
                    {ocupado === p.id ? 'Guardando…' : 'Aceptar'}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </EstadoCarga>
    </div>
  );
}
