// Base de conocimiento pública de Salmi. Es deliberadamente pequeña y estable:
// para un FAQ de postulación no hace falta una base vectorial.
//
// Las vacantes son una copia corta de frontend/src/lib/vacantes.ts. Si cambian
// los cargos publicados, actualiza ambos archivos.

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
    palabrasClave: [
      'postular',
      'postulacion',
      'postulación',
      'postularme',
      'formulario',
      'cv',
      'curriculum',
      'curriculum vitae',
      'enviar',
      'inscribirse',
      'espontanea',
      'espontánea',
    ],
    contenido:
      'Completa el formulario en /postular con tus datos, el área y el cargo de interés. Recibirás un código de referencia y el equipo de Reclutamiento y Selección revisará tus antecedentes. También puedes dejar una postulación espontánea si no encuentras tu cargo y revisar todas las ofertas en https://trabajos.aquachile.com.',
  },
  {
    id: 'proceso',
    titulo: 'Etapas del proceso',
    palabrasClave: ['proceso', 'etapas', 'pasos', 'revision', 'revisión', 'entrevista', 'entrevistas', 'cierre', 'oferta', 'demora', 'cuanto', 'cuánto'],
    contenido:
      'El proceso considera postulación, revisión de antecedentes, entrevistas y cierre. Si avanzas, recibirás una oferta formal. Los plazos dependen de cada cargo y se informan durante el proceso. Para revisar todas las ofertas vigentes, visita https://trabajos.aquachile.com.',
  },
  {
    id: 'empresa',
    titulo: 'Sobre AquaChile',
    palabrasClave: [
      'empresa',
      'aquachile',
      'aqua chile',
      'salmon',
      'salmón',
      'salmones',
      'productora',
      'compania',
      'compañía',
      'cultivo',
      'historia',
      'colaboradores',
      'regiones',
      'sur',
      'chile',
      'que hace',
    ],
    contenido:
      'AquaChile es una empresa productora de salmones nacida en el sur de Chile. Trabaja con un modelo integrado, desde la genética y el agua dulce hasta el proceso y el cuidado del producto. Tiene más de 5.000 colaboradores y presencia en la Araucanía, Los Ríos, Los Lagos, Aysén y Magallanes. Se organiza en 9 áreas de trabajo.',
  },
  {
    id: 'areas',
    titulo: 'Áreas y equipos',
    palabrasClave: ['area', 'área', 'areas', 'áreas', 'carrera', 'desarrollo', 'crecer', 'produccion', 'producción', 'planta de alimentos', 'industrial', 'comercial', 'suministro', 'personas', 'administracion', 'administración', 'finanzas', 'sustentabilidad', 'practicas', 'prácticas'],
    contenido:
      'Las 9 áreas son: Producción (centros de cultivo y pisciculturas), Planta de Alimentos (alimento y nutrición), Industrial (plantas de proceso, mantención, calidad y seguridad), Comercial (gestión y logística), Cadena de Suministro, Personas (reclutamiento, desarrollo y cultura), Administración y Finanzas, Asuntos Corporativos y Sustentabilidad, y Prácticas y Memorias.',
  },
  {
    id: 'vacantes',
    titulo: 'Vacantes disponibles',
    palabrasClave: [
      'vacante',
      'vacantes',
      'oferta',
      'ofertas',
      'cargo',
      'cargos',
      'trabajo',
      'trabajos',
      'trabajar',
      'empleo',
      'empleos',
      'puesto',
      'puestos',
      'disponible',
      'disponibles',
      'abiertas',
      'buscan',
      'contratando',
      'pega',
    ],
    contenido:
      'Cargos publicados actualmente:\n- Técnico Mantenimiento Proceso · Industrial · Planta Calbuco, Los Lagos · Turno\n- Planificador Producción · Industrial · Planta Magallanes, Puerto Natales · Jornada completa\n- Analista Logística · Comercial · Oficina Puerto Montt, Los Lagos · Jornada completa\n- Operador Máquina · Industrial · Planta Quellón, Chiloé · Turno\n- Asistente Laboratorio · Planta de Alimentos · Planta Alimentos, Pargua · Jornada completa\n- Programa de Prácticas 2026 · Prácticas y Memorias · Los Lagos · Práctica\n\nPara requisitos, vigencia y postulación, revisa cada oferta en https://trabajos.aquachile.com o completa el formulario en /postular.',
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
      'El Programa de Prácticas 2026 está publicado en https://trabajos.aquachile.com. Para prácticas y memorias, revisa las oportunidades vigentes o deja una postulación espontánea en /postular.',
  },
  {
    id: 'ubicaciones',
    titulo: 'Ubicaciones de las plantas y sedes',
    palabrasClave: ['ubicacion', 'ubicación', 'planta', 'plantas', 'sede', 'calbuco', 'puerto montt', 'pargua', 'quellon', 'quellón', 'puerto natales', 'llegar', 'direccion', 'dirección', 'mapa', 'ruta'],
    contenido:
      'Nuestras operaciones están en la Araucanía, Los Ríos, Los Lagos, Aysén y Magallanes. Hay plantas y sedes en Calbuco, Puerto Montt, Pargua, Quellón y Puerto Natales. La dirección exacta se informa en la oferta y en la citación a entrevista.',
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

// Palabras que aparecen en casi cualquier pregunta y esconden la intención.
const VACIAS = new Set([
  'que', 'de', 'la', 'el', 'en', 'y', 'a', 'los', 'las', 'un', 'una', 'por', 'con', 'para', 'es', 'al', 'lo',
  'como', 'mas', 'pero', 'sus', 'le', 'ya', 'o', 'este', 'esta', 'si', 'porque', 'entre', 'cuando', 'muy',
  'sin', 'sobre', 'tambien', 'me', 'hasta', 'hay', 'donde', 'quien', 'desde', 'todo', 'nos', 'durante', 'todos',
  'les', 'ni', 'contra', 'otros', 'ese', 'eso', 'ante', 'ellos', 'esto', 'mi', 'antes', 'algunos', 'unos', 'yo',
  'otro', 'otras', 'otra', 'tanto', 'esa', 'estos', 'mucho', 'quienes', 'nada', 'muchos', 'cual', 'poco', 'ella',
  'estar', 'estas', 'algunas', 'algo', 'nosotros', 'mis', 'tu', 'te', 'ti', 'tus', 'ellas', 'os', 'mio', 'mia',
  'ser', 'son', 'fue', 'era', 'han', 'he', 'ha', 'tiene', 'tienen', 'puedo', 'puede', 'pueden', 'quiero',
  'quisiera', 'necesito', 'saber', 'hace', 'hacen',
]);

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function seleccionarConocimiento(mensaje: string, limite = 3): string {
  const consulta = normalizar(mensaje);
  const palabras = consulta
    .split(/[^a-z0-9ñ]+/i)
    .filter((p) => p.length >= 3 && !VACIAS.has(p));

  const puntuadas = SECCIONES.map((seccion) => {
    const titulo = normalizar(seccion.titulo);
    const texto = normalizar(`${seccion.titulo} ${seccion.palabrasClave.join(' ')}`);
    let puntaje = 0;
    for (const palabra of palabras) {
      if (titulo.includes(palabra)) puntaje += 2;
      else if (texto.includes(palabra)) puntaje += 1;
    }
    return { seccion, puntaje };
  })
    .filter(({ puntaje }) => puntaje > 0)
    .sort((a, b) => b.puntaje - a.puntaje)
    .slice(0, limite);

  const elegidas = puntuadas.length > 0 ? puntuadas.map(({ seccion }) => seccion) : SECCIONES.slice(0, 2);

  return elegidas.map((seccion) => `## ${seccion.titulo}\n${seccion.contenido}`).join('\n\n');
}
