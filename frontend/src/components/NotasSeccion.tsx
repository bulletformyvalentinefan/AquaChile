// Notas de seguimiento de una solicitud. Se guardan en MongoDB (CRUD completo).
import { useState, type FormEvent } from 'react';
import { mensajeError } from '../api/cliente';
import { apiNotas, type Nota } from '../api/notas';
import { useSesion } from '../context/SesionContext';
import { useCarga } from '../lib/useCarga';
import { Alert, Button, Card, Chip, Empty, Textarea } from './ui';

const aEtiquetas = (texto: string) =>
  texto.split(',').map((t) => t.trim()).filter(Boolean);

export function NotasSeccion({ solicitudId }: { solicitudId: string }) {
  const { usuario } = useSesion();
  const puedeEscribir = usuario?.rol !== 'jefatura';
  const { datos, cargando, error, recargar } = useCarga(() => apiNotas.listar(solicitudId), [solicitudId]);
  const [texto, setTexto] = useState('');
  const [etiquetas, setEtiquetas] = useState('');
  const [editando, setEditando] = useState<Nota | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setErrorAccion(null);
    setEnviando(true);
    try {
      if (editando) await apiNotas.actualizar(editando.id, { texto, etiquetas: aEtiquetas(etiquetas) });
      else await apiNotas.crear({ solicitudId, texto, etiquetas: aEtiquetas(etiquetas) });
      setTexto('');
      setEtiquetas('');
      setEditando(null);
      await recargar();
    } catch (err) {
      setErrorAccion(mensajeError(err));
    } finally {
      setEnviando(false);
    }
  }

  async function eliminar(nota: Nota) {
    setErrorAccion(null);
    try {
      await apiNotas.eliminar(nota.id);
      await recargar();
    } catch (err) {
      setErrorAccion(mensajeError(err));
    }
  }

  function editar(nota: Nota) {
    setEditando(nota);
    setTexto(nota.texto);
    setEtiquetas(nota.etiquetas.join(', '));
  }

  const esMia = (n: Nota) => usuario?.rol === 'admin' || n.autorId === usuario?.id;

  return (
    <Card>
      <h2 className="font-semibold mb-3">Notas de seguimiento</h2>
      {(error || errorAccion) && <Alert tone="err">{error ?? errorAccion}</Alert>}

      {puedeEscribir && (
        <form onSubmit={guardar} className="flex flex-col gap-2 mb-4">
          <Textarea aria-label="Texto de la nota" rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe una nota…" required minLength={3} maxLength={1000} />
          <input
            aria-label="Etiquetas"
            className="border border-line rounded-md h-10 px-3 text-sm"
            value={etiquetas}
            onChange={(e) => setEtiquetas(e.target.value)}
            placeholder="Etiquetas separadas por coma (opcional)"
          />
          <div className="flex gap-2">
            <Button type="submit" sm disabled={enviando}>{editando ? 'Guardar cambios' : 'Agregar nota'}</Button>
            {editando && (
              <Button type="button" sm variant="ghost" onClick={() => { setEditando(null); setTexto(''); setEtiquetas(''); }}>Cancelar</Button>
            )}
          </div>
        </form>
      )}

      {cargando ? (
        <Empty>Cargando…</Empty>
      ) : !datos?.length ? (
        <Empty>Aún no hay notas.</Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {datos.map((n) => (
            <li key={n.id} className="border-b border-line pb-3 last:border-0">
              <p className="whitespace-pre-wrap break-words text-[13px]">{n.texto}</p>
              <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-muted">
                <span>{n.autorNombre} · {new Date(n.creadoEn).toLocaleString('es-CL')}</span>
                {n.etiquetas.map((t) => <Chip key={t}>{t}</Chip>)}
                {esMia(n) && puedeEscribir && (
                  <span className="ml-auto flex gap-3">
                    <button className="underline" onClick={() => editar(n)}>Editar</button>
                    <button className="underline" onClick={() => void eliminar(n)}>Eliminar</button>
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
