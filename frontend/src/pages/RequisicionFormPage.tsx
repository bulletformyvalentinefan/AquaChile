import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiS1 } from '../api/s1';
import { Alert, Button, Card, Field, Input, PageHeader, Select, Textarea } from '../components/ui';
import { useCarga } from '../lib/useCarga';
import type { NuevaRequisicion } from '../lib/types';

const VACIO: NuevaRequisicion = {
  titulo: '',
  plantaId: '',
  cargo: '',
  familia: '',
  headcount: 1,
  prioridad: 'normal',
  fechaRequerida: '',
  descripcion: '',
};

export function RequisicionFormPage() {
  const navigate = useNavigate();
  const { datos: catalogos } = useCarga(() => apiS1.catalogos(), []);
  const [form, setForm] = useState<NuevaRequisicion>(VACIO);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const set = <K extends keyof NuevaRequisicion>(k: K, v: NuevaRequisicion[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setGuardando(true);
    try {
      const creada = await apiS1.requisiciones.crear({
        ...form,
        plantaId: form.plantaId || null,
        fechaRequerida: form.fechaRequerida || null,
      });
      navigate(`/requisiciones/${creada.id}`);
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      <PageHeader title="Nueva requisición" subtitle="Define la vacante y envíala a aprobación." />
      {error && <Alert tone="err">{error}</Alert>}
      <Card>
        <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
          <Field label="Título" htmlFor="titulo" required className="md:col-span-2">
            <Input id="titulo" value={form.titulo} onChange={(e) => set('titulo', e.target.value)} />
          </Field>
          <Field label="Planta" htmlFor="planta">
            <Select id="planta" value={form.plantaId ?? ''} onChange={(e) => set('plantaId', e.target.value)}>
              <option value="">Sin planta</option>
              {catalogos?.plantas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </Select>
          </Field>
          <Field label="Familia" htmlFor="familia" required>
            <Select id="familia" value={form.familia} onChange={(e) => set('familia', e.target.value)}>
              <option value="">Selecciona…</option>
              {catalogos?.familias.map((f) => <option key={f.id} value={f.nombre}>{f.nombre}</option>)}
            </Select>
          </Field>
          <Field label="Cargo" htmlFor="cargo" required>
            <Input id="cargo" value={form.cargo} onChange={(e) => set('cargo', e.target.value)} />
          </Field>
          <Field label="Cupos" htmlFor="headcount" required>
            <Input id="headcount" type="number" min={1} max={100} value={form.headcount} onChange={(e) => set('headcount', Number(e.target.value))} />
          </Field>
          <Field label="Prioridad" htmlFor="prioridad">
            <Select id="prioridad" value={form.prioridad} onChange={(e) => set('prioridad', e.target.value as NuevaRequisicion['prioridad'])}>
              <option value="baja">Baja</option>
              <option value="normal">Normal</option>
              <option value="alta">Alta</option>
            </Select>
          </Field>
          <Field label="Fecha requerida" htmlFor="fecha">
            <Input id="fecha" type="date" value={form.fechaRequerida ?? ''} onChange={(e) => set('fechaRequerida', e.target.value)} />
          </Field>
          <Field label="Descripción" htmlFor="descripcion" className="md:col-span-2">
            <Textarea id="descripcion" rows={4} value={form.descripcion} onChange={(e) => set('descripcion', e.target.value)} />
          </Field>
          <div className="md:col-span-2 flex justify-end gap-2">
            <Button variant="ghost" type="button" onClick={() => navigate('/requisiciones')}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Crear requisición'}</Button>
          </div>
        </form>
      </Card>
    </>
  );
}
