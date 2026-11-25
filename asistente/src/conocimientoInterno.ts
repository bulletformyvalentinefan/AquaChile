// Conocimiento estable de la consola interna. Es pequeño a propósito: se
// inyecta completo en el modo general para que Salmi no invente secciones.
export const CONOCIMIENTO_PANEL = `
## Qué es esta consola
Consola interna de evaluaciones psicolaborales de AquaChile. Gestiona las
postulaciones del formulario público, los candidatos, las solicitudes, la
evaluación, los documentos y la coordinación con Microsoft 365.

## Secciones
- /panel: resumen y pendientes del usuario.
- /postulaciones: revisión de las postulaciones recibidas (admin y analista).
- /candidatos: registrar o editar candidatos (admin y analista).
- /solicitudes: listado y ficha de cada solicitud. La ficha muestra cargo,
  familia, estado, responsable, evaluación y documentos. Crear y editar:
  admin y analista. Cambiar estado y evaluación: admin y evaluador.
- /planner: tareas del plan de Planner y reuniones de Teams.
- /estadisticas: métricas del proceso.
- /archivos: biblioteca de SharePoint organizada por responsable, mes y
  postulante. Muestra la carpeta real; el CV, la entrevista y el informe se
  cargan desde la ficha de la solicitud.
- /m365: configuración del workspace de Microsoft 365, solo para admin.
- /asistente: Salmi en modo general y en modo con contexto.

## Roles
admin, analista, evaluador y jefatura. La interfaz y el backend aplican los
permisos; no todas las personas ven o editan lo mismo.

## Estados
- Solicitud: Pendiente, En proceso, Finalizada.
- Evaluación: Borrador, Completada.
- Postulación: Pendiente, Aceptada, Rechazada.

## Documentos
CV en PDF, entrevista en Word e informe en Excel. Se guardan en SharePoint;
PostgreSQL conserva los metadatos, el enlace y el texto extraído. El CV que
llega por el formulario público también se lee para poder resumirlo.

## Qué puede hacer Salmi
Explicar la consola y el proceso, resumir un CV o una carpeta cuando se abre
con contexto, señalar brechas y sugerir preguntas de entrevista. No crea ni
modifica registros, no ve candidatos sin contexto, no recomienda contratar ni
rechazar y no asigna puntajes.
`.trim();
