// Modelo de candidato (RF02, RF03).

export interface Candidato {
  id: string;
  nombre: string;
  correo: string;
  telefono: string;
  cargo: string; // cargo al que postula
  familia: string;
  creadoEn: string;
  actualizadoEn: string;
}

// TODO: esquemas zod para crear y editar un candidato (ver solicitudes.model.ts como ejemplo).
//   - nombre: obligatorio, mínimo 3 caracteres
//   - correo: obligatorio, formato válido, único
//   - telefono: obligatorio, formato chileno (+56 9 XXXX XXXX)
//   - cargo: obligatorio
//   - familia: una de FAMILIAS_CARGO (catalogos.ts)
