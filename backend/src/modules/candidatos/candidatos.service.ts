// Reglas de negocio de candidatos: existencia y correo único (RF02, RF03).
import { HttpError, noEncontrado } from '../../errores.js';
import type { CambiosCandidato, FiltrosCandidato, NuevoCandidato } from './candidatos.model.js';
import type { RepoCandidatos } from './candidatos.repository.js';

const CORREO_DUPLICADO = 'Ya existe un candidato con ese correo';

// PostgreSQL devuelve el código 23505 cuando se viola un constraint unique.
function esCorreoDuplicado(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: unknown }).code === '23505';
}

export function crearServicioCandidatos(candidatos: RepoCandidatos) {
  async function obtener(id: string) {
    const candidato = await candidatos.obtener(id);
    if (!candidato) throw noEncontrado('Candidato');
    return candidato;
  }

  async function crear(datos: NuevoCandidato) {
    try {
      return await candidatos.crear(datos);
    } catch (error) {
      if (esCorreoDuplicado(error)) throw new HttpError(409, CORREO_DUPLICADO, { correo: CORREO_DUPLICADO });
      throw error;
    }
  }

  async function actualizar(id: string, cambios: CambiosCandidato) {
    await obtener(id);
    try {
      const actualizado = await candidatos.actualizar(id, cambios);
      if (!actualizado) throw noEncontrado('Candidato');
      return actualizado;
    } catch (error) {
      if (esCorreoDuplicado(error)) throw new HttpError(409, CORREO_DUPLICADO, { correo: CORREO_DUPLICADO });
      throw error;
    }
  }

  return {
    listar: (filtros: FiltrosCandidato) => candidatos.listar(filtros),
    obtener,
    crear,
    actualizar,
    async eliminar(id: string) {
      if (!(await candidatos.eliminar(id))) throw noEncontrado('Candidato');
    },
  };
}

export type ServicioCandidatos = ReturnType<typeof crearServicioCandidatos>;
