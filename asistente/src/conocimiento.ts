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
      'Este sitio es una demo académica DSY1104, no el portal oficial de AquaChile. /postular solo permite probar el formulario con datos ficticios, sin datos personales ni CV real; los datos de prueba enviados se guardan en la demo y la confirmación es genérica. No inicia un proceso laboral ni genera revisión por reclutadores o contacto de AquaChile. Para postular de verdad, utiliza https://trabajos.aquachile.com, el portal oficial de empleos.',
  },
  {
    id: 'proceso',
    titulo: 'Etapas del proceso',
    palabrasClave: ['proceso', 'etapas', 'pasos', 'revision', 'revisión', 'entrevista', 'entrevistas', 'cierre', 'oferta', 'demora', 'cuanto', 'cuánto'],
    contenido:
      'La demo académica DSY1104 simula un flujo de reclutamiento con datos ficticios. No realiza entrevistas, contratación ni ofertas laborales y no tiene plazos de respuesta de reclutadores. Las etapas y plazos reales deben consultarse en https://trabajos.aquachile.com, el portal oficial; no se tramitan desde este prototipo.',
  },
  {
    id: 'vacantes',
    titulo: 'Vacantes disponibles',
    palabrasClave: ['vacante', 'vacantes', 'ofertas', 'cargos', 'trabajos', 'empleos', 'puestos', 'disponibles', 'abiertas'],
    contenido:
      'Las vacantes mostradas en la demo académica DSY1104 son referencias estáticas, no una lista de ofertas vigentes. Para confirmar disponibilidad, ubicación, jornada y postular realmente, visita https://trabajos.aquachile.com, el portal oficial de empleos. Este prototipo solo admite datos ficticios.',
  },
  {
    id: 'requisitos',
    titulo: 'Requisitos para postular',
    palabrasClave: ['requisito', 'requisitos', 'experiencia', 'estudios', 'titulo', 'título', 'licencia', 'edad', 'documentos'],
    contenido:
      'En esta demo académica DSY1104 usa solo datos ficticios y nunca datos personales ni un CV real. Los requisitos para empleos reales dependen de cada publicación y deben consultarse en https://trabajos.aquachile.com, el portal oficial de empleos; no se verifican en este prototipo.',
  },
  {
    id: 'practicas',
    titulo: 'Prácticas y memorias',
    palabrasClave: ['practica', 'práctica', 'practicas', 'prácticas', 'memoria', 'tesis', 'estudiante', 'egresado'],
    contenido:
      'Para prácticas, memorias o programas de estudiantes reales, consulta disponibilidad y requisitos en https://trabajos.aquachile.com, el portal oficial de empleos. /postular pertenece a la demo académica DSY1104 y solo guarda datos ficticios de prueba; no inscribe en programas reales.',
  },
  {
    id: 'ubicaciones',
    titulo: 'Ubicaciones de las plantas y sedes',
    palabrasClave: ['ubicacion', 'ubicación', 'planta', 'plantas', 'sede', 'calbuco', 'puerto montt', 'pargua', 'quellon', 'quellón', 'puerto natales', 'llegar', 'direccion', 'dirección', 'mapa', 'ruta'],
    contenido:
      'Las ubicaciones de la demo académica DSY1104 son referencias de Calbuco, Puerto Montt, Pargua, Quellón y Puerto Natales. Este prototipo no cita a entrevistas ni calcula rutas o distancias. Confirma ubicaciones y ofertas reales en https://trabajos.aquachile.com, el portal oficial.',
  },
  {
    id: 'estado',
    titulo: 'Estado de una postulación',
    palabrasClave: ['estado', 'postulacion', 'postulación', 'avance', 'resultado', 'respuesta', 'no me han', 'cuando me', 'cuándo me'],
    contenido:
      'Este asistente de la demo académica DSY1104 no consulta estados individuales. Un envío a /postular guarda datos ficticios de prueba, no una postulación laboral, y no genera contacto de reclutadores. Si postulaste por un canal real, consulta los canales indicados en https://trabajos.aquachile.com, el portal oficial.',
  },
  {
    id: 'contacto',
    titulo: 'Contacto y ayuda humana',
    palabrasClave: ['contacto', 'correo', 'telefono', 'teléfono', 'hablar', 'persona', 'humano', 'ayuda', 'reclutamiento'],
    contenido:
      'Este prototipo académico DSY1104 no conecta con Reclutamiento y Selección ni ofrece atención humana de AquaChile. No dejes consultas ni datos personales en /postular o en el chat. Para empleo real, revisa los canales indicados en https://trabajos.aquachile.com, el portal oficial.',
  },
  {
    id: 'privacidad',
    titulo: 'Privacidad y datos personales',
    palabrasClave: ['privacidad', 'datos', 'pii', 'rut', 'correo', 'telefono', 'teléfono', 'proteccion', 'protección', 'consentimiento'],
    contenido:
      'La demo académica DSY1104 solo admite datos ficticios. No ingreses RUT, teléfonos, correos, datos sensibles ni CV reales en el chat o el formulario. Los datos de prueba enviados por /postular se guardan en la demo; el consentimiento corresponde a esa prueba, no a un proceso de selección real. Para postulaciones reales utiliza https://trabajos.aquachile.com, el portal oficial.',
  },
  {
    id: 'demo',
    titulo: 'Sobre este asistente',
    palabrasClave: ['salmi', 'asistente', 'ia', 'inteligencia artificial', 'demo', 'desarrollo', 'ficticio', 'ficticios'],
    contenido:
      'Salmi pertenece a un proyecto académico DSY1104, una demo no oficial inspirada en AquaChile que solo admite datos ficticios. Puede equivocarse. No recibe postulaciones laborales reales, no toma decisiones de contratación ni conecta con reclutadores. Para buscar empleo y postular realmente utiliza https://trabajos.aquachile.com, el portal oficial.',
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
