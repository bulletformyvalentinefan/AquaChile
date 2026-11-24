# Prueba del agente por rol

> Fecha: 2026-11-23. Entorno: backend y pod locales sobre la base ficticia de la demo.
> Las propuestas de escritura se cancelaron y las conversaciones se eliminaron:
> la prueba no modificó candidatos, solicitudes ni requisiciones.

## Alcance

Se recorrieron las tareas habituales de cada rol con lenguaje natural, usando el
modelo real y datos ficticios:

| Rol | Casos |
|---|---|
| Admin | Bandeja, buscar postulante, aceptar, solicitudes sin responsable, crear requisición, asignar, agendar y cambiar estado. |
| Analista | Bandeja, buscar postulante, aceptar, solicitudes sin responsable, crear requisición y crear solicitud. |
| Evaluador | Mis solicitudes, ficha propia, borrador de evaluación, intento de completar, solicitud ajena, postulaciones y herramienta de admin. |
| Jefatura | Mis requisiciones, crear requisición, editar requisición, ficha prohibida y postulaciones prohibidas. |

## Resultado

**26 escenarios: 24 OK en la última corrida** (incluye un caso omitido por falta
de candidato sin proceso, validado por separado). Los dos restantes fueron las
consultas de bandeja de admin y analista: recibieron `503` porque el proveedor
LLM devolvió una respuesta vacía; las mismas consultas habían pasado en corridas
anteriores. No hubo fallos de permisos, de datos ni de acciones. La corrida verificó:

- acceso al asistente para los cuatro roles;
- catálogo distinto por rol;
- `buscar_postulante` encuentra pendientes y `listar_solicitudes` lista solo lo permitido;
- aceptar devuelve `solicitudId` y encadena la siguiente acción;
- las propuestas nombran a la persona y conservan los UUID sin `[CONTACTO]`;
- el evaluador solo opera sus solicitudes y no puede completar la evaluación;
- la jefatura no abre fichas, candidatos ni postulaciones;
- ninguna propuesta se ejecutó sin confirmación.

## Límites de esta prueba

- No es un E2E de navegador: valida API, agente, permisos y trazas de herramientas.
- No se agregaron tests al repositorio por decisión de alcance; el smoke se ejecutó
  como script temporal y requiere backend, pod, base y modelo disponibles.
- Crear o editar candidatos con correo y teléfono sigue siendo una tarea de
  formulario: el LLM no recibe PII. El agente puede preparar el resto del flujo.
- La evaluación psicolaboral se registra como `Borrador`; marcarla `Completada`
  sigue siendo una acción humana en la consola.
- Los resultados dependen del modelo real; una respuesta puede variar sin que
  cambien los permisos ni los datos.
