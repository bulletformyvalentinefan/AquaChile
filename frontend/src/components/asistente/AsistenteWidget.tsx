import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ModoAsistente } from '../../lib/tiposAsistente';
import { Markdown } from '../Markdown';
import { useAsistenteContexto } from './AsistenteContexto';
import { SalmiAvatar } from './SalmiAvatar';
import { useAsistente } from './useAsistente';

const SUGERENCIAS_PUBLICO = ['¿Cómo postulo?', '¿Qué vacantes hay?', 'Etapas del proceso'];
const SUGERENCIAS_INTERNO = ['¿Qué puedo hacer en el panel?', 'Estados del proceso', 'Crear una solicitud'];
const SUGERENCIAS_FICHA = ['Resume la experiencia', 'Brechas frente al cargo', 'Sugiere 5 preguntas'];
const SUGERENCIAS_CARPETA = ['Resume los archivos', '¿Qué documentos hay?', 'Sugiere preguntas de entrevista'];

export function AsistenteWidget({ modo }: { modo: ModoAsistente }) {
  const { contexto } = useAsistenteContexto();
  const { mensajes, entrada, setEntrada, enviando, error, enviar, limpiar } = useAsistente({ modo, contexto });
  const [abierto, setAbierto] = useState(false);
  const [contextoAbierto, setContextoAbierto] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const finRef = useRef<HTMLDivElement>(null);

  const esPublico = modo === 'publico';
  const enFicha = Boolean(contexto.solicitudId || contexto.candidatoId);
  const sugerencias = esPublico
    ? SUGERENCIAS_PUBLICO
    : contexto.tipo === 'carpeta'
      ? SUGERENCIAS_CARPETA
      : enFicha
        ? SUGERENCIAS_FICHA
        : SUGERENCIAS_INTERNO;

  useEffect(() => {
    if (!abierto) return;
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    finRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [abierto, mensajes, enviando]);

  useEffect(() => {
    if (!abierto) return;
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false);
    };
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, [abierto]);

  useEffect(() => {
    setContextoAbierto(false);
  }, [contexto.solicitudId, contexto.candidatoId]);

  function enviarSugerencia(texto: string) {
    void enviar(texto);
  }

  return (
    <>
      {!abierto && (
        <button
          type="button"
          aria-label="Abrir asistente Salmi"
          onClick={() => setAbierto(true)}
          className="fixed bottom-4 right-4 z-50 inline-flex h-14 w-14 items-center justify-center rounded-full border border-ink bg-paper shadow-[0_8px_28px_rgba(33,31,29,0.18)] transition hover:bg-surface"
        >
          <SalmiAvatar size={44} />
        </button>
      )}

      {abierto && (
        <section
          role="dialog"
          aria-label="Asistente Salmi"
          aria-modal="false"
          className="fixed bottom-4 left-3 right-3 z-40 flex h-[min(620px,calc(100vh-2rem))] flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_24px_80px_rgba(33,31,29,0.18)] sm:left-auto sm:right-4 sm:w-[390px]"
        >
          <header className="flex items-start gap-3 border-b border-line bg-paper px-4 py-3">
            <SalmiAvatar size={40} />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-[18px] font-medium leading-tight text-ink">Salmi</h2>
              <p className="mt-0.5 truncate text-[12px] text-muted">
                {esPublico ? 'Asistente de reclutamiento' : 'Asistente interno'}
              </p>
              {!esPublico && contexto.etiqueta && (
                contexto.detalles?.length ? (
                  <button
                    type="button"
                    onClick={() => setContextoAbierto((v) => !v)}
                    aria-expanded={contextoAbierto}
                    className="mt-1 inline-flex max-w-full items-center gap-1.5 rounded-full border border-line px-2 py-0.5 text-[11px] text-muted transition hover:border-ink hover:text-ink"
                  >
                    <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-mint" aria-hidden />
                    <span className="truncate">Contexto: {contexto.etiqueta}</span>
                    <span className="material-symbols-rounded text-[14px]" aria-hidden>
                      {contextoAbierto ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>
                ) : (
                  <p className="mt-1 inline-flex max-w-full items-center gap-1.5 rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">
                    <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden />
                    <span className="truncate">Contexto: {contexto.etiqueta}</span>
                  </p>
                )
              )}
            </div>
            <div className="flex items-center gap-0.5">
              {mensajes.length > 0 && (
                <button
                  type="button"
                  onClick={limpiar}
                  aria-label="Limpiar conversación"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-surface hover:text-ink"
                >
                  <span className="material-symbols-rounded text-[18px]" aria-hidden>
                    restart_alt
                  </span>
                </button>
              )}
              <button
                type="button"
                aria-label="Cerrar asistente"
                onClick={() => setAbierto(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-surface hover:text-ink"
              >
                <span className="material-symbols-rounded text-[20px]" aria-hidden>
                  close
                </span>
              </button>
            </div>
          </header>

          {!esPublico && contextoAbierto && contexto.detalles?.length ? (
            <div className="border-b border-line bg-surface px-4 py-3">
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
                {contexto.detalles.map((d) => (
                  <div key={d.etiqueta} className={d.etiqueta === 'Observaciones' ? 'col-span-2' : ''}>
                    <dt className="text-[9px] uppercase tracking-[0.1em] text-muted">{d.etiqueta}</dt>
                    <dd className="mt-0.5 line-clamp-2 text-ink">{d.valor || '—'}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite" aria-busy={enviando}>
            {mensajes.length === 0 && (
              <div className="space-y-3">
                <p className="px-1 text-[13px] text-muted">
                  {esPublico ? 'Hola, soy Salmi. ¿En qué te ayudo?' : 'Hola, soy Salmi. ¿Qué revisamos?'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {sugerencias.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => enviarSugerencia(s)}
                      className="rounded-full border border-line bg-paper px-2.5 py-1.5 text-left text-[11px] text-ink transition hover:border-ink hover:bg-surface"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mensajes.map((m) => (
              <div key={m.id} className={m.rol === 'usuario' ? 'flex justify-end' : 'flex justify-start'}>
                <div
                  className={`max-w-[88%] rounded-2xl border px-3.5 py-2.5 text-[13px] leading-relaxed ${
                    m.rol === 'usuario'
                      ? 'whitespace-pre-wrap rounded-br-md border-ink bg-ink text-paper'
                      : 'rounded-bl-md border-line bg-paper text-ink'
                  }`}
                >
                  {m.rol === 'asistente' ? <Markdown texto={m.texto} /> : m.texto}
                  {m.aviso && <p className="mt-2 border-t border-line pt-2 text-[10px] leading-snug text-muted">{m.aviso}</p>}
                </div>
              </div>
            ))}

            {enviando && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-line bg-paper px-3.5 py-2.5 text-[12px] text-muted">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink" />
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink [animation-delay:120ms]" />
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink [animation-delay:240ms]" />
                  <span className="ml-1">Salmi está pensando…</span>
                </div>
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-xl border border-line border-l-4 border-l-danger bg-danger-bg px-3 py-2 text-[12px] text-danger">
                {error}
              </div>
            )}

            {mensajes.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {sugerencias.slice(0, 2).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => enviarSugerencia(s)}
                    className="rounded-full border border-line bg-paper px-2 py-1 text-left text-[10px] text-muted transition hover:border-ink hover:text-ink"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            <div ref={finRef} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); void enviar(entrada); }} className="border-t border-line bg-paper p-3">
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                value={entrada}
                maxLength={1000}
                onChange={(e) => setEntrada(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void enviar(entrada);
                  }
                }}
                placeholder={esPublico ? 'Escribe tu pregunta…' : 'Pregunta sobre el perfil o el panel…'}
                aria-label="Mensaje para Salmi"
                className="max-h-24 min-h-10 flex-1 resize-none rounded-xl border border-line bg-paper px-3 py-2 text-[13px] text-ink outline-none hover:border-ink focus:border-ink"
              />
              <button
                type="submit"
                disabled={enviando || !entrada.trim()}
                className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[10px] border border-ink bg-ink text-paper transition hover:bg-[#383633] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Enviar mensaje"
              >
                <span className="material-symbols-rounded text-[20px]" aria-hidden>
                  send
                </span>
              </button>
            </div>
            {esPublico && (
              <Link
                to="/postular"
                onClick={() => setAbierto(false)}
                className="mt-2 inline-block text-[10px] text-muted underline underline-offset-2 hover:text-ink"
              >
                Probar formulario
              </Link>
            )}
          </form>
        </section>
      )}
    </>
  );
}
