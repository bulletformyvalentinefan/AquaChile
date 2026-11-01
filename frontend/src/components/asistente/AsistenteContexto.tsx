// Contexto de la ficha abierta. Permite que Salmi sepa qué solicitud está en
// pantalla sin aceptar contexto crudo desde el navegador: solo comparte el id.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { ContextoAsistente } from '../../lib/tiposAsistente';

interface Valor {
  contexto: ContextoAsistente;
  setContexto: (contexto: ContextoAsistente) => void;
}

const NOOP: Valor = { contexto: {}, setContexto: () => {} };
const Ctx = createContext<Valor | null>(null);

export function AsistenteProvider({ children }: { children: ReactNode }) {
  const [contexto, setContexto] = useState<ContextoAsistente>({});
  const valor = useMemo(() => ({ contexto, setContexto }), [contexto]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

// Fuera del provider (tests o páginas públicas) devuelve un noop estable.
export function useAsistenteContexto(): Valor {
  return useContext(Ctx) ?? NOOP;
}
