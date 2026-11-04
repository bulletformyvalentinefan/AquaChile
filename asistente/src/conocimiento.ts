// Base de conocimiento pública de Salmi. Es deliberadamente pequeña y estable:
// para un FAQ de postulación no hace falta una base vectorial.
//
// La lista canónica de vacantes vive en frontend/src/lib/vacantes.ts. Aquí solo
// se enlaza al portal para no duplicar ofertas que pueden quedar obsoletas.

interface Seccion {
  id: string;
  titulo: string;
  palabrasClave: string[];
  contenido: string;
}

const SECCIONES: Seccion[] = [
  {
    id: 'postular',
    titulo: 'Cómo postular',
    palabrasClave: ['postular', 'postulacion', 'postulación', 'formulario', 'cv', 'curriculum', 'curriculum vitae', 'enviar', 'inscribirse'],
    contenido:
      'Completa el formulario en /postular con tus datos, el área y el cargo de interés. Recibirás un código de referencia y el equipo de Reclutamiento y Selección revisará tus antecedentes. También puedes revisar todas las ofertas en https://trabajos.aquachile.com.',
  },
  {
    id: 'proceso',
    titulo: 'Etapas del proceso',
    palabrasClave: ['proceso', 'etapas', 'pasos', 'revision', 'revisión', 'entrevista', 'entrevistas', 'cierre', 'oferta', 'demora', 'cuanto', 'cuánto'],
    contenido:
      'El proceso considera postulación, revisión de antecedentes, entrevistas y cierre. Los plazos dependen de cada cargo y se informan durante el proceso. Para revisar todas las ofertas vigentes, visita https://trabajos.aquachile.com.',
  },
  {
    id: 'vacantes',
    titulo: 'Vacantes disponibles',
    palabrasClave: ['vacante', 'vacantes', 'ofertas', 'cargos', 'trabajos', 'empleos', 'puestos', 'disponibles', 'abiertas'],
    contenido:
      'Las vacantes publicadas en este sitio son referencias. Para revisar todas las ofertas vigentes y confirmar disponibilidad, ubicación y jornada, visita https://trabajos.aquachile.com.',
  },
  {
    id: 'requisitos',
    titulo: 'Requisitos para postular',
    palabrasClave: ['requisito', 'requisitos', 'experiencia', 'estudios', 'titulo', 'título', 'licencia', 'edad', 'documentos'],
    contenido:
      'Los requisitos dependen de cada cargo y se indican en la oferta. Revisa la publicación correspondiente en https://trabajos.aquachile.com.',
  },
  {
    id: 'practicas',
    titulo: 'Prácticas y memorias',
    palabrasClave: ['practica', 'práctica', 'practicas', 'prácticas', 'memoria', 'tesis', 'estudiante', 'egresado'],
    contenido:
      'Para prácticas y memorias, revisa las oportunidades publicadas en https://trabajos.aquachile.com o deja una postulación espontánea en /postular.',
  },
  {
    id: 'ubicaciones',
    titulo: 'Ubicaciones de las plantas y sedes',
    palabrasClave: ['ubicacion', 'ubicación', 'planta', 'plantas', 'sede', 'calbuco', 'puerto montt', 'pargua', 'quellon', 'quellón', 'puerto natales', 'llegar', 'direccion', 'dirección', 'mapa', 'ruta'],
    contenido:
      'Nuestras operaciones están en Calbuco, Puerto Montt, Pargua, Quellón y Puerto Natales. La dirección exacta se informa en la oferta y en la citación a entrevista.',
  },
  {
    id: 'estado',
    titulo: 'Estado de una postulación',
    palabrasClave: ['estado', 'postulacion', 'postulación', 'avance', 'resultado', 'respuesta', 'no me han', 'cuando me', 'cuándo me'],
    contenido:
      'Este asistente no consulta estados individuales. Si ya postulaste, revisa los canales de contacto indicados en la oferta o en https://trabajos.aquachile.com.',
  },
  {
    id: 'contacto',
    titulo: 'Contacto y ayuda humana',
    palabrasClave: ['contacto', 'correo', 'telefono', 'teléfono', 'hablar', 'persona', 'humano', 'ayuda', 'reclutamiento'],
    contenido:
      'Para consultas de Reclutamiento y Selección, revisa los canales indicados en https://trabajos.aquachile.com.',
  },
  {
    id: 'privacidad',
    titulo: 'Privacidad y datos personales',
    palabrasClave: ['privacidad', 'datos', 'pii', 'rut', 'correo', 'telefono', 'teléfono', 'proteccion', 'protección', 'consentimiento'],
    contenido:
      'No compartas RUT, teléfonos, correos ni datos sensibles en el chat. Tus datos personales se tratan según el consentimiento del formulario de postulación.',
  },
  {
    id: 'asistente',
    titulo: 'Sobre este asistente',
    palabrasClave: ['salmi', 'asistente', 'ia', 'inteligencia artificial'],
    contenido:
      'Salmi es el asistente de reclutamiento de AquaChile. Responde con información pública del proceso y puede equivocarse. No toma decisiones de contratación ni reemplaza la revisión humana.',
  },
];

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function seleccionarConocimiento(mensaje: string, limite = 3): string {
  const consulta = normalizar(mensaje);
  const palabras = consulta.split(/[^a-z0-9áéíóúñ]+/i).filter((p) => p.length >= 3);

  const puntuadas = SECCIONES.map((seccion) => {
    const texto = normalizar(`${seccion.titulo} ${seccion.palabrasClave.join(' ')}`);
    let puntaje = 0;
    for (const palabra of palabras) {
      if (texto.includes(palabra)) puntaje += 1;
    }
    return { seccion, puntaje };
  })
    .filter(({ puntaje }) => puntaje > 0)
    .sort((a, b) => b.puntaje - a.puntaje)
    .slice(0, limite);

  const elegidas = puntuadas.length > 0 ? puntuadas.map(({ seccion }) => seccion) : SECCIONES.slice(0, 2);

  return elegidas.map((seccion) => `## ${seccion.titulo}\n${seccion.contenido}`).join('\n\n');
}
