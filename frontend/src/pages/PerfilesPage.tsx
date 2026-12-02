import { useState, type FormEvent } from 'react';
import { mensajeError } from '../api/cliente';
import { apiS1 } from '../api/s1';
import { Alert, Button, Card, CardTitle, Chip, Empty, Field, Input, PageHeader, Select, Textarea, capitalizar, toneEstado } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { fechaCorta } from '../lib/fechas';
import { useCarga } from '../lib/useCarga';

function lineas(texto: string): string[] {
  return texto.split('\n').map((x) => x.trim()).filter(Boolean);
}

export function PerfilesPage() {
  const { usuario } = useSesion();
  const { datos: catalogos } = useCarga(() => apiS1.catalogos(), []);
  const { datos: perfiles, cargando, error, recargar } = useCarga(() => apiS1.perfiles.listar(), []);
  const [cargo, setCargo] = useState('');
  const [familia, setFamilia] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [competencias, setCompetencias] = useState('');
  const [tests, setTests] = useState('');
  const [preguntas, setPreguntas] = useState('');
  const [errorForm, setErrorForm] = useState('');
  const [guardando, setGuardando] = useState(false);
  const puedeEditar = usuario ? puede(usuario.rol, 'editarPerfiles') : false;

  async function crear(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setErrorForm('');
    try {
      await apiS1.perfiles.crear({
        cargo,
        familia,
        descripcion,
        competencias: lineas(competencias),
        tests: lineas(tests),
        preguntas: lineas(preguntas),
      });
      setCargo('');
      setDescripcion('');
      setCompetencias('');
      setTests('');
      setPreguntas('');
      await recargar();
    } catch (err) {
      setErrorForm(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  }

  async function aprobar(id: string) {
    setErrorForm('');
    try {
      await apiS1.perfiles.aprobar(id);
      await recargar();
    } catch (err) {
      setErrorForm(mensajeError(err));
    }
  }

  return (
    <>
      <PageHeader
        title="Cargos"
        subtitle="Define competencias, pruebas y preguntas para cada cargo. Para abrir una búsqueda, crea una vacante."
      />
      {(error || errorForm) && <Alert tone="err">{error ?? errorForm}</Alert>}
      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card>
          <CardTitle title="Nuevo cargo" description="Crea una nueva versión de la ficha del cargo." />
          <p className="mb-3 text-[12px] leading-relaxed text-muted">
            La ficha del cargo define cómo se evalúa. La vacante es la búsqueda concreta que se publica.
          </p>
          <form onSubmit={crear} className="grid gap-3">
            <Field label="Familia" htmlFor="perfil-familia" required>
              <Select id="perfil-familia" value={familia} onChange={(e) => setFamilia(e.target.value)}>
                <option value="">Selecciona…</option>
                {catalogos?.familias.map((f) => <option key={f.id} value={f.nombre}>{f.nombre}</option>)}
              </Select>
            </Field>
            <Field label="Nombre del cargo" htmlFor="perfil-cargo" required>
              <Input id="perfil-cargo" value={cargo} onChange={(e) => setCargo(e.target.value)} />
            </Field>
            <Field label="Descripción" htmlFor="perfil-descripcion">
              <Textarea id="perfil-descripcion" rows={3} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
            </Field>
            <Field label="Competencias (una por línea)" htmlFor="perfil-competencias">
              <Textarea id="perfil-competencias" rows={3} value={competencias} onChange={(e) => setCompetencias(e.target.value)} />
            </Field>
            <Field label="Tests (uno por línea)" htmlFor="perfil-tests">
              <Textarea id="perfil-tests" rows={2} value={tests} onChange={(e) => setTests(e.target.value)} />
            </Field>
            <Field label="Preguntas (una por línea)" htmlFor="perfil-preguntas">
              <Textarea id="perfil-preguntas" rows={3} value={preguntas} onChange={(e) => setPreguntas(e.target.value)} />
            </Field>
            <Button type="submit" disabled={!puedeEditar || guardando}>{guardando ? 'Guardando…' : 'Crear cargo'}</Button>
          </form>
        </Card>
        <Card>
          <CardTitle title="Cargos" description="Los más recientes primero. Cada aprobación deja la versión inmutable." />
          {!error && (cargando ? <Empty>Cargando…</Empty> : !perfiles?.length ? <Empty>Sin perfiles.</Empty> : (
            <div className="space-y-3">
              {perfiles.map((p) => (
                <div key={p.id} className="rounded-lg border border-line p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{p.cargo} · v{p.version}</p>
                      <p className="text-[12px] text-muted">{p.familia} · creado {fechaCorta(p.creadoEn)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Chip tone={toneEstado(p.estado)}>{capitalizar(p.estado)}</Chip>
                      {p.estado === 'borrador' && puedeEditar && (
                        <Button sm variant="ghost" onClick={() => void aprobar(p.id)}>Aprobar</Button>
                      )}
                    </div>
                  </div>
                  {p.descripcion && <p className="mt-2 text-[12px] text-muted">{p.descripcion}</p>}
                  {p.competencias.length > 0 && <p className="mt-2 text-[12px]">Competencias: {p.competencias.join(', ')}</p>}
                </div>
              ))}
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}
