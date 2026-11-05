import { describe, expect, it } from 'vitest';
import { crearClienteAsistente, type ChatAsistenteRequest } from './asistente.cliente.js';

const perfil: ChatAsistenteRequest['perfil'] = {
  candidatoNombre: 'Lucas Prueba',
  cargo: 'Técnico de mantención',
  familiaCargo: 'Técnico B C',
  estado: 'En proceso',
  responsable: 'Elena Evaluadora',
  observaciones: '',
  cvTexto: 'Lucas Prueba\nlucas@correo.test\n+56 9 1234 5678\nExperiencia en mantenimiento preventivo.',
  documentos: 'Archivos en la carpeta:\n- cv: cv-lucas.pdf (5 KB)',
};

function clienteLocal() {
  return crearClienteAsistente({ nodeEnv: 'development' });
}

describe('cliente local del asistente', () => {
  it('usa el CV y los archivos para sugerir preguntas sin LLM', async () => {
    const r = await clienteLocal().chat({
      modo: 'interno',
