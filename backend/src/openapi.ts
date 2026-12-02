// Especificación OpenAPI de la API interna y pública.
// Se mantiene a mano porque las rutas usan Express + zod, sin generador.
const error = {
  type: 'object',
  required: ['error'],
  properties: {
    error: { type: 'string', example: 'Datos inválidos' },
    campos: {
      type: 'object',
      additionalProperties: { type: 'string' },
      example: { correo: 'Ingresa un correo válido' },
    },
  },
};

const errorRespuestas = {
  400: { description: 'Datos inválidos', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  401: { description: 'Sesión requerida', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  403: { description: 'Permiso insuficiente', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  404: { description: 'Recurso no encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  409: { description: 'Conflicto de estado o duplicado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
};

const sesion = [{ sessionHeader: [] }];
const idParam = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string', format: 'uuid' },
};

const requisicion = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    codigo: { type: 'string', example: 'REQ-2026-001' },
    titulo: { type: 'string', example: 'Operador de planta - Planta Calbuco' },
    plantaId: { type: 'string', format: 'uuid', nullable: true },
    plantaNombre: { type: 'string', nullable: true, example: 'Calbuco' },
    cargoId: { type: 'string', format: 'uuid' },
    cargo: { type: 'string', example: 'Operador de planta' },
    familia: { type: 'string', example: 'Operativo' },
    headcount: { type: 'integer', example: 4 },
    prioridad: { type: 'string', enum: ['baja', 'normal', 'alta'] },
    fechaRequerida: { type: 'string', format: 'date', nullable: true },
    estado: { type: 'string', enum: ['borrador', 'pendiente', 'aprobada', 'publicada', 'cerrada', 'cancelada'] },
    descripcion: { type: 'string' },
    ubicacion: { type: 'string', example: 'Calbuco' },
    modalidad: { type: 'string', enum: ['presencial', 'hibrida', 'remota'] },
    funciones: { type: 'string' },
    requisitos: { type: 'string' },
    beneficios: { type: 'string' },
    sueldoRango: { type: 'string', example: '$850.000 - $1.100.000 líquido' },
    fechaPublicacion: { type: 'string', format: 'date-time', nullable: true },
    filtros: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          pregunta: { type: 'string' },
          respuestaEsperada: { type: 'boolean' },
          excluyente: { type: 'boolean' },
        },
      },
    },
  },
};

const solicitud = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    candidatoId: { type: 'string', format: 'uuid' },
    candidatoNombre: { type: 'string', example: 'Pedro Ficticio' },
    cargo: { type: 'string', example: 'Operador de planta' },
    familia: { type: 'string', example: 'Operativo' },
    estado: { type: 'string', enum: ['Pendiente', 'En proceso', 'Finalizada'] },
    responsableId: { type: 'string', format: 'uuid', nullable: true },
    responsableNombre: { type: 'string', nullable: true },
    etapaPlanner: { type: 'string', example: 'Evaluación Recibida' },
    fechaEntrevista: { type: 'string', format: 'date', nullable: true },
    horaEntrevista: { type: 'string', nullable: true },
    joinWebUrl: { type: 'string', nullable: true },
    sharepointFolderPath: { type: 'string', nullable: true, example: 'Camila Fuentes/2026/11/Pedro Ficticio - Operador de planta' },
    observaciones: { type: 'string' },
  },
};

const candidato = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    nombre: { type: 'string', example: 'Pedro Ficticio' },
    correo: { type: 'string', format: 'email', example: 'pedro@correo.test' },
    telefono: { type: 'string', example: '+56 9 1111 1111' },
    cargo: { type: 'string' },
    familia: { type: 'string' },
  },
};

const evaluacion = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    solicitudId: { type: 'string', format: 'uuid' },
    fecha: { type: 'string', format: 'date' },
    estado: { type: 'string', enum: ['Borrador', 'Completada'] },
    resultado: { type: 'string', enum: ['Recomendado', 'Recomendado con observaciones', 'No recomendado'], nullable: true },
    observaciones: { type: 'string' },
    competencias: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          nombre: { type: 'string' },
          puntaje: { type: 'integer', minimum: 1, maximum: 5 },
          comentario: { type: 'string' },
        },
      },
    },
  },
};

const postulacion = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    nombre: { type: 'string', example: 'Pedro Ficticio' },
    correo: { type: 'string', format: 'email', example: 'pedro@correo.test' },
    telefono: { type: 'string', example: '+56 9 1111 1111' },
    cargo: { type: 'string', example: 'Operador de planta' },
    familia: { type: 'string' },
    requisicionId: { type: 'string', format: 'uuid', nullable: true },
    estado: { type: 'string', enum: ['Pendiente', 'Aceptada', 'Rechazada'] },
    filtroEstado: { type: 'string', enum: ['pendiente', 'cumple', 'no_cumple'] },
    cvUrl: { type: 'string', nullable: true },
    cvNombre: { type: 'string', nullable: true },
    solicitudId: { type: 'string', format: 'uuid', nullable: true },
    creadoEn: { type: 'string', format: 'date-time' },
  },
};

const documento = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    solicitudId: { type: 'string', format: 'uuid' },
    tipo: { type: 'string', enum: ['cv', 'entrevista', 'informe'] },
    nombreOriginal: { type: 'string', example: 'CV - Pedro Ficticio.pdf' },
    mime: { type: 'string', example: 'application/pdf' },
    bytes: { type: 'integer', example: 1034989 },
    url: { type: 'string', nullable: true },
    proveedor: { type: 'string', enum: ['base', 'sharepoint'] },
    creadoEn: { type: 'string', format: 'date-time' },
  },
};

export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'AquaChile · Reclutamiento y Evaluación Psicolaboral',
    version: '1.0.0',
    description: [
      'API del MVP de reclutamiento y evaluación psicolaboral.',
      '',
      '**Sesión:** las rutas internas usan `Authorization: Bearer <token>`; el token se obtiene en `/api/auth/login`.',
      '',
      '**Datos:** solo de postulantes que aceptaron el tratamiento de sus datos.',
    ].join('\n'),
  },
  servers: [
    { url: 'https://aquachile.plop.blog', description: 'Entorno desplegado' },
    { url: 'http://localhost:3000', description: 'Desarrollo local' },
  ],
  tags: [
    { name: 'Salud' },
    { name: 'Autenticación' },
    { name: 'Candidatos' },
    { name: 'Solicitudes' },
    { name: 'Evaluaciones' },
    { name: 'Ofertas' },
    { name: 'Portal público' },
    { name: 'Documentos' },
    { name: 'Indicadores' },
    { name: 'Microsoft 365' },
  ],
  components: {
    securitySchemes: {
      sessionHeader: {
        type: 'apiKey',
        in: 'header',
        name: 'x-usuario-id',
        description: 'Atajo de desarrollo y tests. En producción solo se acepta Bearer.',
      },
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Token firmado que devuelve /api/auth/login. Válido 12 horas.',
      },
    },
    schemas: { Error: error, Requisicion: requisicion, Solicitud: solicitud, Candidato: candidato, Evaluacion: evaluacion, Postulacion: postulacion, Documento: documento },
  },
  paths: {
    '/api/salud': {
      get: {
        tags: ['Salud'],
        summary: 'Liveness del proceso',
        operationId: 'salud',
        responses: { 200: { description: 'Servicio activo', content: { 'application/json': { example: { ok: true, servicio: 'aquachile-api' } } } } },
      },
    },
    '/api/salud/ready': {
      get: {
        tags: ['Salud'],
        summary: 'Readiness con base de datos',
        operationId: 'saludReady',
        responses: {
          200: { description: 'Base disponible', content: { 'application/json': { example: { ok: true, base: 'ok' } } } },
          503: { description: 'Base no disponible', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Autenticación'],
        summary: 'Inicia sesión con correo y contraseña',
        description: 'Devuelve el usuario y un token firmado de 12 horas.',
        operationId: 'login',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['correo', 'password'], properties: { correo: { type: 'string', format: 'email' }, password: { type: 'string', format: 'password' } } },
              example: { correo: 'analista@empresa.cl', password: '••••••••' },
            },
          },
        },
        responses: {
          200: {
            description: 'Usuario autenticado',
            content: {
              'application/json': {
                example: { id: '00000000-0000-4000-8000-000000000002', nombre: 'Ana Morales', correo: 'analista@demo.cl', rol: 'analista' },
              },
            },
          },
          400: errorRespuestas[400],
          401: errorRespuestas[401],
          429: { description: 'Demasiados intentos', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        },
      },
    },
    '/api/usuarios': {
      get: {
        tags: ['Autenticación'],
        summary: 'Lista usuarios internos',
        operationId: 'listarUsuarios',
        security: sesion,
        parameters: [{ name: 'rol', in: 'query', schema: { type: 'string', enum: ['admin', 'analista', 'evaluador', 'jefatura'] } }],
        responses: { 200: { description: 'Usuarios', content: { 'application/json': { example: [{ id: '00000000-0000-4000-8000-000000000003', nombre: 'Elena Rojas', correo: 'evaluador@demo.cl', rol: 'evaluador' }] } } }, 401: errorRespuestas[401] },
      },
    },
    '/api/catalogos': {
      get: {
        tags: ['Ofertas'],
        summary: 'Plantas, familias y cargos',
        operationId: 'catalogos',
        responses: { 200: { description: 'Catálogos', content: { 'application/json': { example: { plantas: [{ id: '1896cd5f-5793-465c-b4cd-2c526e1b0c59', nombre: 'Aysén' }], familias: [], cargos: [] } } } } },
      },
    },
    '/api/candidatos': {
      get: {
        tags: ['Candidatos'],
        summary: 'Lista y busca candidatos',
        operationId: 'listarCandidatos',
        security: sesion,
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', maximum: 200, default: 200 } },
        ],
        responses: {
          200: { description: 'Candidatos', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Candidato' } } } } },
          401: errorRespuestas[401],
          403: errorRespuestas[403],
        },
      },
      post: {
        tags: ['Candidatos'],
        summary: 'Crea un candidato',
        operationId: 'crearCandidato',
        security: sesion,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nombre', 'correo', 'telefono', 'cargo', 'familia'],
                properties: {
                  nombre: { type: 'string', minLength: 3 },
                  correo: { type: 'string', format: 'email' },
                  telefono: { type: 'string' },
                  cargo: { type: 'string' },
                  familia: { type: 'string' },
                },
              },
              example: { nombre: 'Pedro Ficticio', correo: 'pedro@correo.test', telefono: '+56 9 1111 1111', cargo: 'Operador de planta', familia: 'Operativo' },
            },
          },
        },
        responses: {
          201: { description: 'Candidato creado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Candidato' } } } },
          400: errorRespuestas[400],
          401: errorRespuestas[401],
          403: errorRespuestas[403],
          409: errorRespuestas[409],
        },
      },
    },
    '/api/candidatos/{id}': {
      get: {
        tags: ['Candidatos'],
        summary: 'Obtiene un candidato',
        operationId: 'obtenerCandidato',
        security: sesion,
        parameters: [idParam],
        responses: { 200: { description: 'Candidato', content: { 'application/json': { schema: { $ref: '#/components/schemas/Candidato' } } } }, 404: errorRespuestas[404] },
      },
      put: {
        tags: ['Candidatos'],
        summary: 'Actualiza un candidato',
        operationId: 'actualizarCandidato',
        security: sesion,
        parameters: [idParam],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' }, example: { telefono: '+56 9 2222 2222' } } } },
        responses: { 200: { description: 'Candidato actualizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Candidato' } } } }, 400: errorRespuestas[400], 404: errorRespuestas[404] },
      },
    },
    '/api/solicitudes': {
      get: {
        tags: ['Solicitudes'],
        summary: 'Lista solicitudes con filtros',
        operationId: 'listarSolicitudes',
        security: sesion,
        parameters: [
          { name: 'estado', in: 'query', schema: { type: 'string', enum: ['Pendiente', 'En proceso', 'Finalizada'] } },
          { name: 'responsableId', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', maximum: 200 } },
        ],
        responses: { 200: { description: 'Solicitudes', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Solicitud' } } } } }, 401: errorRespuestas[401] },
      },
      post: {
        tags: ['Solicitudes'],
        summary: 'Crea una solicitud de evaluación',
        operationId: 'crearSolicitud',
        security: sesion,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['candidatoId', 'cargo', 'familia', 'responsableId'],
                properties: {
                  candidatoId: { type: 'string', format: 'uuid' },
                  cargo: { type: 'string' },
                  familia: { type: 'string' },
                  responsableId: { type: 'string', format: 'uuid' },
                  observaciones: { type: 'string' },
                },
              },
              example: { candidatoId: '10000000-0000-4000-8000-000000000001', cargo: 'Operador de planta', familia: 'Operativo', responsableId: '00000000-0000-4000-8000-000000000003', observaciones: 'Evaluación inicial' },
            },
          },
        },
        responses: { 201: { description: 'Solicitud creada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Solicitud' } } } }, 400: errorRespuestas[400], 403: errorRespuestas[403] },
      },
    },
    '/api/solicitudes/{id}': {
      get: {
        tags: ['Solicitudes'],
        summary: 'Detalle de una solicitud',
        operationId: 'obtenerSolicitud',
        security: sesion,
        parameters: [idParam],
        responses: { 200: { description: 'Solicitud', content: { 'application/json': { schema: { $ref: '#/components/schemas/Solicitud' } } } }, 404: errorRespuestas[404] },
      },
      put: {
        tags: ['Solicitudes'],
        summary: 'Actualiza responsable y observaciones',
        operationId: 'actualizarSolicitud',
        security: sesion,
        parameters: [idParam],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' }, example: { responsableId: '00000000-0000-4000-8000-000000000003', observaciones: 'Reasignada' } } } },
        responses: { 200: { description: 'Solicitud actualizada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Solicitud' } } } }, 400: errorRespuestas[400], 404: errorRespuestas[404] },
      },
    },
    '/api/solicitudes/{id}/estado': {
      patch: {
        tags: ['Solicitudes'],
        summary: 'Cambia el estado de la solicitud',
        description: 'Transiciones permitidas: Pendiente → En proceso → Finalizada.',
        operationId: 'cambiarEstadoSolicitud',
        security: sesion,
        parameters: [idParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['estado'], properties: { estado: { type: 'string', enum: ['Pendiente', 'En proceso', 'Finalizada'] } } },
              example: { estado: 'En proceso' },
            },
          },
        },
        responses: { 200: { description: 'Estado actualizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Solicitud' } } } }, 400: errorRespuestas[400], 403: errorRespuestas[403], 409: errorRespuestas[409] },
      },
    },
    '/api/evaluaciones': {
      get: {
        tags: ['Evaluaciones'],
        summary: 'Lista evaluaciones',
        operationId: 'listarEvaluaciones',
        security: sesion,
        responses: { 200: { description: 'Evaluaciones', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Evaluacion' } } } } } },
      },
      post: {
        tags: ['Evaluaciones'],
        summary: 'Registra una evaluación',
        operationId: 'crearEvaluacion',
        security: sesion,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['solicitudId', 'fecha'],
                properties: {
                  solicitudId: { type: 'string', format: 'uuid' },
                  fecha: { type: 'string', format: 'date' },
                  observaciones: { type: 'string' },
                  competencias: { type: 'array', items: { type: 'object' } },
                },
              },
              example: { solicitudId: '20000000-0000-4000-8000-000000000001', fecha: '2026-11-30', observaciones: 'Entrevista realizada', competencias: [{ nombre: 'Trabajo en equipo', puntaje: 4, comentario: 'Evidencia clara' }] },
            },
          },
        },
        responses: { 201: { description: 'Evaluación creada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Evaluacion' } } } }, 400: errorRespuestas[400], 403: errorRespuestas[403] },
      },
    },
    '/api/requisiciones': {
      get: {
        tags: ['Ofertas'],
        summary: 'Lista requisiciones y ofertas',
        operationId: 'listarRequisiciones',
        security: sesion,
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'estado', in: 'query', schema: { type: 'string' } },
          { name: 'familia', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Requisiciones', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Requisicion' } } } } }, 401: errorRespuestas[401] },
      },
      post: {
        tags: ['Ofertas'],
        summary: 'Crea una requisición',
        operationId: 'crearRequisicion',
        security: sesion,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['titulo', 'cargo', 'familia'],
                properties: {
                  titulo: { type: 'string' },
                  cargo: { type: 'string' },
                  familia: { type: 'string' },
                  plantaId: { type: 'string', format: 'uuid', nullable: true },
                  headcount: { type: 'integer', default: 1 },
                  prioridad: { type: 'string', enum: ['baja', 'normal', 'alta'] },
                  fechaRequerida: { type: 'string', format: 'date', nullable: true },
                  descripcion: { type: 'string' },
                  ubicacion: { type: 'string' },
                  modalidad: { type: 'string', enum: ['presencial', 'hibrida', 'remota'] },
                  funciones: { type: 'string' },
                  requisitos: { type: 'string' },
                  beneficios: { type: 'string' },
                  sueldoRango: { type: 'string' },
                },
              },
              example: {
                titulo: 'Operador de planta - Planta Calbuco',
                cargo: 'Operador de planta',
                familia: 'Operativo',
                headcount: 4,
                prioridad: 'normal',
                descripcion: 'Cobertura de turnos rotativos.',
                ubicacion: 'Calbuco',
                modalidad: 'presencial',
                funciones: 'Operar la línea de proceso y registrar parámetros.',
                requisitos: 'Enseñanza media completa y disponibilidad para turnos.',
                beneficios: 'Seguro complementario y casino en planta.',
                sueldoRango: '$850.000 - $1.100.000 líquido',
              },
            },
          },
        },
        responses: { 201: { description: 'Requisición creada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Requisicion' } } } }, 400: errorRespuestas[400], 403: errorRespuestas[403] },
      },
    },
    '/api/requisiciones/{id}': {
      get: {
        tags: ['Ofertas'],
        summary: 'Detalle de una requisición',
        operationId: 'obtenerRequisicion',
        security: sesion,
        parameters: [idParam],
        responses: { 200: { description: 'Requisición', content: { 'application/json': { schema: { $ref: '#/components/schemas/Requisicion' } } } }, 404: errorRespuestas[404] },
      },
      put: {
        tags: ['Ofertas'],
        summary: 'Edita una requisición en borrador o pendiente',
        operationId: 'actualizarRequisicion',
        security: sesion,
        parameters: [idParam],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Requisicion' } } } },
        responses: { 200: { description: 'Requisición actualizada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Requisicion' } } } }, 409: errorRespuestas[409] },
      },
    },
    '/api/requisiciones/{id}/{accion}': {
      post: {
        tags: ['Ofertas'],
        summary: 'Ejecuta una transición de la requisición',
        operationId: 'accionRequisicion',
        security: sesion,
        parameters: [
          idParam,
          { name: 'accion', in: 'path', required: true, schema: { type: 'string', enum: ['enviar', 'aprobar', 'rechazar', 'publicar', 'cerrar', 'cancelar'] } },
        ],
        requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { comentario: { type: 'string' } } }, example: { comentario: '' } } } },
        responses: { 200: { description: 'Requisición actualizada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Requisicion' } } } }, 409: errorRespuestas[409] },
      },
    },
    '/api/public/empleos': {
      get: {
        tags: ['Portal público'],
        summary: 'Ofertas publicadas',
        description: 'No requiere sesión. Filtra por texto y por categoría.',
        operationId: 'listarEmpleosPublicos',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Busca en título y cargo' },
          { name: 'familia', in: 'query', schema: { type: 'string' }, description: 'Categoría o familia del cargo' },
        ],
        responses: { 200: { description: 'Ofertas publicadas', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Requisicion' } } } } } },
      },
    },
    '/api/public/empleos/{id}': {
      get: {
        tags: ['Portal público'],
        summary: 'Detalle público de una oferta',
        operationId: 'obtenerEmpleoPublico',
        parameters: [idParam],
        responses: { 200: { description: 'Oferta', content: { 'application/json': { schema: { $ref: '#/components/schemas/Requisicion' } } } }, 404: errorRespuestas[404] },
      },
    },
    '/api/public/postulaciones': {
      post: {
        tags: ['Portal público'],
        summary: 'Postulación pública con CV',
        description: 'Acepta JSON con el CV en base64. El archivo queda en una carpeta privada con nombre e identificador único.',
        operationId: 'crearPostulacionPublica',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nombre', 'correo', 'telefono', 'cargo', 'familia', 'cv'],
                properties: {
                  nombre: { type: 'string' },
                  correo: { type: 'string', format: 'email' },
                  telefono: { type: 'string' },
                  cargo: { type: 'string' },
                  familia: { type: 'string' },
                  requisicionId: { type: 'string', format: 'uuid' },
                  mensaje: { type: 'string' },
                  website: { type: 'string', description: 'Honeypot: debe ir vacío' },
                  cv: {
                    type: 'object',
                    required: ['nombre', 'mime', 'contenido'],
                    properties: {
                      nombre: { type: 'string', example: 'CV - Pedro Ficticio.pdf' },
                      mime: { type: 'string', example: 'application/pdf' },
                      contenido: { type: 'string', format: 'byte', description: 'PDF de hasta 5 MB en base64' },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Postulación recibida', content: { 'application/json': { example: { codigo: 'A1B2C3D4' } } } },
          400: errorRespuestas[400],
          409: errorRespuestas[409],
          413: { description: 'Archivo mayor a 5 MB' },
          429: { description: 'Límite público alcanzado' },
        },
      },
    },
    '/api/postulaciones': {
      get: {
        tags: ['Portal público'],
        summary: 'Bandeja interna de postulaciones',
        operationId: 'listarPostulaciones',
        security: sesion,
        parameters: [
          { name: 'estado', in: 'query', schema: { type: 'string', enum: ['Pendiente', 'Aceptada', 'Rechazada'] } },
          { name: 'keywords', in: 'query', schema: { type: 'string' }, description: 'Palabras clave separadas por coma sobre el texto del CV' },
        ],
        responses: { 200: { description: 'Postulaciones', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Postulacion' } } } } }, 401: errorRespuestas[401] },
      },
    },
    '/api/postulaciones/{id}/aceptar': {
      patch: {
        tags: ['Portal público'],
        summary: 'Acepta y convierte en candidato/solicitud',
        operationId: 'aceptarPostulacion',
        security: sesion,
        parameters: [idParam],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['responsableId'], properties: { responsableId: { type: 'string', format: 'uuid' } } } } } },
        responses: { 200: { description: 'Postulación aceptada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Postulacion' } } } }, 409: errorRespuestas[409] },
      },
    },
    '/api/postulaciones/{id}/rechazar': {
      patch: {
        tags: ['Portal público'],
        summary: 'Rechaza una postulación con motivo',
        operationId: 'rechazarPostulacion',
        security: sesion,
        parameters: [idParam],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['motivo'], properties: { motivo: { type: 'string' } } }, example: { motivo: 'No cumple los requisitos mínimos.' } } } },
        responses: { 200: { description: 'Postulación rechazada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Postulacion' } } } }, 400: errorRespuestas[400] },
      },
    },
    '/api/solicitudes/{id}/documentos': {
      get: {
        tags: ['Documentos'],
        summary: 'Lista documentos de una solicitud',
        operationId: 'listarDocumentos',
        security: sesion,
        parameters: [idParam],
        responses: { 200: { description: 'Documentos', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Documento' } } } } }, 404: errorRespuestas[404] },
      },
    },
    '/api/solicitudes/{id}/documentos/{tipo}': {
      put: {
        tags: ['Documentos'],
        summary: 'Sube CV, entrevista o informe',
        description: 'Cuerpo binario. El nombre y el MIME viajan en `x-nombre-archivo` y `x-mime`.',
        operationId: 'subirDocumento',
        security: sesion,
        parameters: [
          idParam,
          { name: 'tipo', in: 'path', required: true, schema: { type: 'string', enum: ['cv', 'entrevista', 'informe'] } },
          { name: 'x-nombre-archivo', in: 'header', required: true, schema: { type: 'string' } },
          { name: 'x-mime', in: 'header', required: true, schema: { type: 'string' } },
        ],
        requestBody: { required: true, content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } } },
        responses: {
          201: { description: 'Documento guardado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Documento' } } } },
          400: errorRespuestas[400],
          413: { description: 'Archivo mayor a 5 MB' },
        },
      },
    },
    '/api/documentos/{id}/download': {
      get: {
        tags: ['Documentos'],
        summary: 'Descarga autenticada del documento',
        description: 'Devuelve el archivo desde SharePoint. Si el documento antiguo no tiene `itemId`, redirige al enlace original.',
        operationId: 'descargarDocumento',
        security: sesion,
        parameters: [idParam],
        responses: {
          200: { description: 'Archivo binario', content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } } },
          302: { description: 'Redirección a un enlace externo confiable' },
          401: errorRespuestas[401],
          404: errorRespuestas[404],
        },
      },
    },
    '/api/dashboard': {
      get: {
        tags: ['Indicadores'],
        summary: 'Panel operativo por rol',
        operationId: 'dashboard',
        security: sesion,
        responses: { 200: { description: 'Indicadores del panel', content: { 'application/json': { example: { alcance: 'global', indicadores: {} } } } }, 401: errorRespuestas[401] },
      },
    },
    '/api/estadisticas': {
      get: {
        tags: ['Indicadores'],
        summary: 'Estadísticas del proceso',
        operationId: 'estadisticas',
        security: sesion,
        responses: { 200: { description: 'Series y embudo', content: { 'application/json': { example: { embudo: [], resultados: [] } } } }, 401: errorRespuestas[401] },
      },
    },
    '/api/m365/estado': {
      get: {
        tags: ['Microsoft 365'],
        summary: 'Estado de la integración Graph',
        operationId: 'estadoM365',
        security: sesion,
        responses: {
          200: {
            description: 'Configuración y workspace',
            content: {
              'application/json': {
                example: { credencialesConfiguradas: true, workspace: { nombre: 'AquaChile Reclutamiento', plannerPlanId: 'C9bid43mFEuW-JutRjPlIGUADJvL' } },
              },
            },
          },
        },
      },
    },
  },
};
