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
  ubicacion: '',
  modalidad: 'presencial',
  funciones: '',
  requisitos: '',
  beneficios: '',
  sueldoRango: '',
  filtros: [],
};

export function RequisicionFormPage() {
  const navigate = useNavigate();
  const { datos: catalogos } = useCarga(() => apiS1.catalogos(), []);
  const [form, setForm] = useState<NuevaRequisicion>(VACIO);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const set = <K extends keyof NuevaRequisicion>(k: K, v: NuevaRequisicion[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const agregarFiltro = () =>
    set('filtros', [
      ...form.filtros,
      { id: crypto.randomUUID(), pregunta: '', respuestaEsperada: true, excluyente: true },
    ]);

  const cambiarFiltro = (id: string, cambios: Partial<NuevaRequisicion['filtros'][number]>) =>
    set('filtros', form.filtros.map((f) => (f.id === id ? { ...f, ...cambios } : f)));

  const quitarFiltro = (id: string) => set('filtros', form.filtros.filter((f) => f.id !== id));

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
      <PageHeader title="Nueva vacante" subtitle="Define la búsqueda para un cargo y envíala a aprobación." />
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
          <Field label="Ubicación" htmlFor="ubicacion">
            <Input id="ubicacion" value={form.ubicacion} onChange={(e) => set('ubicacion', e.target.value)} placeholder="Planta Puerto Montt" />
          </Field>
          <Field label="Modalidad" htmlFor="modalidad">
            <Select id="modalidad" value={form.modalidad} onChange={(e) => set('modalidad', e.target.value as NuevaRequisicion['modalidad'])}>
              <option value="presencial">Presencial</option>
              <option value="hibrida">Híbrida</option>
              <option value="remota">Remota</option>
            </Select>
          </Field>
          <Field label="Sueldo o rango" htmlFor="sueldo">
            <Input id="sueldo" value={form.sueldoRango} onChange={(e) => set('sueldoRango', e.target.value)} placeholder="$850.000 - $1.100.000 líquido" />
          </Field>
          <Field label="Funciones principales" htmlFor="funciones" className="md:col-span-2">
            <Textarea id="funciones" rows={3} value={form.funciones} onChange={(e) => set('funciones', e.target.value)} />
          </Field>
          <Field label="Requisitos" htmlFor="requisitos" className="md:col-span-2">
            <Textarea id="requisitos" rows={3} value={form.requisitos} onChange={(e) => set('requisitos', e.target.value)} />
          </Field>
          <Field label="Beneficios" htmlFor="beneficios" className="md:col-span-2">
            <Textarea id="beneficios" rows={3} value={form.beneficios} onChange={(e) => set('beneficios', e.target.value)} />
          </Field>

          <div className="md:col-span-2 border-t border-line pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Preguntas de filtro</h2>
                <p className="mt-1 text-[12px] text-muted">
                  Se muestran al postular. Si una respuesta excluyente no coincide, la postulación queda marcada como “No cumple”.
                </p>
              </div>
              <Button type="button" variant="ghost" sm onClick={agregarFiltro}>+ Agregar pregunta</Button>
            </div>

            <div className="mt-3 space-y-3">
              {form.filtros.map((filtro, i) => (
                <div key={filtro.id} className="rounded-lg border border-line bg-surface p-3">
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="min-w-[240px] flex-1 text-[12px] font-medium text-ink">
                      Pregunta {i + 1}
                      <Input
                        className="mt-1"
                        value={filtro.pregunta}
                        onChange={(e) => cambiarFiltro(filtro.id, { pregunta: e.target.value })}
                        placeholder="¿Tienes licencia de conducir vigente?"
                      />
                    </label>
                    <label className="text-[12px] font-medium text-ink">
                      Respuesta esperada
                      <Select
                        className="mt-1"
                        value={filtro.respuestaEsperada ? 'si' : 'no'}
                        onChange={(e) => cambiarFiltro(filtro.id, { respuestaEsperada: e.target.value === 'si' })}
                      >
                        <option value="si">Sí</option>
                        <option value="no">No</option>
                      </Select>
                    </label>
                    <label className="flex items-center gap-2 pb-2 text-[12px] text-ink">
                      <input
                        type="checkbox"
                        checked={filtro.excluyente}
                        onChange={(e) => cambiarFiltro(filtro.id, { excluyente: e.target.checked })}
                      />
                      Excluyente
                    </label>
                    <Button type="button" variant="ghost" sm onClick={() => quitarFiltro(filtro.id)}>Quitar</Button>
                  </div>
                </div>
              ))}
              {!form.filtros.length && (
                <p className="text-[12px] text-muted">Sin preguntas de filtro.</p>
              )}
            </div>
          </div>
          <div className="md:col-span-2 flex justify-end gap-2">
            <Button variant="ghost" type="button" onClick={() => navigate('/requisiciones')}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Crear vacante'}</Button>
          </div>
        </form>
      </Card>
    </>
  );
}
