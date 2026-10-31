// Base de conocimiento pública de Salmi. Es deliberadamente pequeña y estable:
// para un FAQ de postulación no hace falta una base vectorial.
//
// Si cambian las vacantes, actualizar también frontend/src/lib/vacantes.ts.
// Los datos son ficticios/de demostración.

interface Seccion {
  id: string;
  titulo: string;
  palabrasClave: string[];
  contenido: string;
}

const VACANTES = [
  'Técnico Mantenimiento Proceso · Industrial · Planta Calbuco, Los Lagos',
  'Planificador Producción · Industrial · Planta Magallanes, Puerto Natales',
  'Analista Logística · Comercial · Oficina Puerto Montt, Los Lagos',
  'Operador Máquina · Industrial · Planta Quellón, Chiloé',
  'Asistente Laboratorio · Planta de Alimentos · Planta Alimentos, Pargua',
  'Programa de Prácticas 2026 · Prácticas y Memorias · Los Lagos',
];

const SECCIONES: Seccion[] = [
  {
    id: 'postular',
    titulo: 'Cómo postular',
    palabrasClave: ['postular', 'postulacion', 'postulación', 'formulario', 'cv', 'curriculum', 'curriculum vitae', 'enviar', 'inscribirse'],
    contenido:
      'Puedes postular en /postular. Completa tus datos, elige el área o cargo de interés y adjunta tu CV en PDF o DOC (máximo 5 MB). Debes aceptar el consentimiento de tratamiento de datos. Recibirás una confirmación genérica; por seguridad no se informa si el correo ya había postulado antes.',
  },
  {
    id: 'proceso',
    titulo: 'Etapas del proceso',
    palabrasClave: ['proceso', 'etapas', 'pasos', 'revision', 'revisión', 'entrevista', 'entrevistas', 'cierre', 'oferta', 'demora', 'cuanto', 'cuánto'],
    contenido:
      'El proceso general tiene cuatro etapas: 1) Postulación; 2) Revisión de antecedentes por Reclutamiento y Selección; 3) Entrevistas; 4) Cierre y eventual oferta. Los tiempos pueden variar según el cargo y la cantidad de postulaciones.',
  },
  {
    id: 'vacantes',
    titulo: 'Vacantes disponibles',
    palabrasClave: ['vacante', 'vacantes', 'ofertas', 'cargos', 'trabajos', 'empleos', 'puestos', 'disponibles', 'abiertas'],
    contenido: `Las ofertas vigentes de la demo son:\n- ${VACANTES.join('\n- ')}\nPuedes revisar todas las publicaciones en https://trabajos.aquachile.com.`,
  },
  {
    id: 'requisitos',
    titulo: 'Requisitos para postular',
    palabrasClave: ['requisito', 'requisitos', 'experiencia', 'estudios', 'titulo', 'título', 'licencia', 'edad', 'documentos'],
    contenido:
      'Los requisitos dependen de cada cargo y están descritos en la oferta. Como base: CV actualizado, disponibilidad para la jornada indicada y cumplir con los requisitos técnicos del puesto. No envíes datos sensibles innecesarios (salud, religión, política, estado civil, etc.).',
  },
  {
    id: 'practicas',
    titulo: 'Prácticas y memorias',
    palabrasClave: ['practica', 'práctica', 'practicas', 'prácticas', 'memoria', 'tesis', 'estudiante', 'egresado'],
    contenido:
      'El Programa de Prácticas 2026 está orientado a estudiantes que buscan su primera experiencia. La postulación se realiza por el mismo formulario /postular y la oferta indica la ubicación y jornada.',
  },
  {
    id: 'ubicaciones',
    titulo: 'Ubicaciones de las plantas y sedes',
    palabrasClave: ['ubicacion', 'ubicación', 'planta', 'plantas', 'sede', 'calbuco', 'puerto montt', 'pargua', 'quellon', 'quellón', 'puerto natales', 'llegar', 'direccion', 'dirección', 'mapa', 'ruta'],
    contenido:
      'Las ubicaciones de la demo son Planta Calbuco (Los Lagos), Oficina Puerto Montt (Los Lagos), Planta Alimentos Pargua, Planta Quellón (Chiloé) y Planta Magallanes (Puerto Natales). La dirección exacta se informa en la oferta y en la citación de la entrevista. Este asistente no calcula rutas ni distancias.',
  },
  {
    id: 'estado',
    titulo: 'Estado de una postulación',
    palabrasClave: ['estado', 'postulacion', 'postulación', 'avance', 'resultado', 'respuesta', 'no me han', 'cuando me', 'cuándo me'],
    contenido:
      'Por privacidad, este asistente público no puede consultar el estado individual de una postulación. Si ya postulaste, revisa el correo asociado a tu postulación o contacta al equipo de Reclutamiento y Selección por los canales oficiales.',
  },
  {
    id: 'contacto',
    titulo: 'Contacto y ayuda humana',
    palabrasClave: ['contacto', 'correo', 'telefono', 'teléfono', 'hablar', 'persona', 'humano', 'ayuda', 'reclutamiento'],
    contenido:
      'Para hablar con una persona, usa el formulario de contacto o vuelve a /postular y deja tu consulta. El equipo de Reclutamiento y Selección revisa las postulaciones desde los canales oficiales de AquaChile.',
  },
  {
    id: 'privacidad',
    titulo: 'Privacidad y datos personales',
    palabrasClave: ['privacidad', 'datos', 'pii', 'rut', 'correo', 'telefono', 'teléfono', 'proteccion', 'protección', 'consentimiento'],
    contenido:
      'No compartas RUT, teléfonos, correos ni datos sensibles con este asistente. Salmi está en un entorno de demostración con datos ficticios y no necesita esos datos para responder. Tus datos personales se tratan según el consentimiento del formulario de postulación.',
  },
  {
    id: 'demo',
    titulo: 'Sobre este asistente',
    palabrasClave: ['salmi', 'asistente', 'ia', 'inteligencia artificial', 'demo', 'desarrollo', 'ficticio', 'ficticios'],
    contenido:
      'Salmi es un asistente de demostración. Responde con información pública del proceso y puede equivocarse. No toma decisiones de contratación ni reemplaza la revisión humana.',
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
