// Helpers de test: renderiza con router + provider usando un repositorio en memoria.
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { crearRepositorioLocal, type Repositorio } from '../lib/repositorio';
import { SolicitudesProvider } from '../lib/SolicitudesContext';
import type { Solicitud } from '../lib/types';

export function archivo(nombre: string, bytes = 10): File {
  return new File([new Uint8Array(bytes)], nombre);
}

export function storageEnMemoria(inicial?: Solicitud[]): Storage {
  const m = new Map<string, string>();
  if (inicial) m.set('aquachile.solicitudes', JSON.stringify(inicial));
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  };
}

export function renderConApp(
  ui: ReactElement,
  { ruta = '/', patron = '*', repositorio = crearRepositorioLocal(storageEnMemoria()) }: { ruta?: string; patron?: string; repositorio?: Repositorio } = {},
) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <SolicitudesProvider repositorio={repositorio}>
        <Routes>
          <Route path={patron} element={ui} />
          <Route path="/solicitud/:id" element={<p>Detalle abierto</p>} />
        </Routes>
      </SolicitudesProvider>
    </MemoryRouter>,
  );
}
