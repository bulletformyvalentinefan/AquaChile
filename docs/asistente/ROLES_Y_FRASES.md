# Salmi — roles, frases y herramientas

Referencia para revisar el agente. La fuente de verdad es
`catalogoParaRol` en `backend/src/modules/asistente/asistente.herramientas.ts`;
este documento debe coincidir con `GET /api/asistente/identidad`.

## Matriz de herramientas

| Herramienta | admin | analista | evaluador | jefatura |
|---|---:|---:|---:|---:|
| `buscar_persona` | sí | sí | sí | sí |
| `ver_ficha` | sí | sí | sí | sí |
| `listar_solicitudes` | sí | sí | sí | sí |
| `listar_postulaciones` | sí | sí | no | no |
| `buscar_postulacion` | sí | sí | no | no |
| `ver_postulacion` | sí | sí | no | no |
| `buscar_postulaciones_ats` | sí | sí | no | no |
| `rechazar_postulaciones_por_filtro` | sí | sí | no | no |
| `ver_carpeta` | sí | sí | sí | no |
| `ver_correos` | sí | sí | sí | no |
| `ver_planner` | sí | sí | sí | no |
| `ver_estadisticas` | sí | sí | sí | sí |
| `listar_usuarios` | sí | sí | no | no |
| `cambiar_estado` | sí | no | sí | no |
| `mover_planner` | sí | sí | sí | no |
| `asignar_responsable` | sí | sí | no | no |
| `aceptar_postulacion` | sí | sí | no | no |
| `rechazar_postulacion` | sí | sí | no | no |
| `agendar_entrevista` | sí | sí | sí | no |
| `enviar_correo` | sí | sí | no | no |
| `generar_informe` | sí | sí | no | no |
| `generar_informe_ia` | sí | sí | no | no |

## Frases frecuentes

| Rol | Frase | Herramienta esperada |
|---|---|---|
| admin/analista | “¿cuántas postulaciones llegaron hoy?” | `listar_postulaciones` con `desde` y `hasta` de Chile |
| admin/analista | “muéstrame las postulaciones de operario” | `listar_postulaciones` con `cargo` |
| admin/analista | “las postulaciones de Benjamín” | `buscar_postulacion`, luego `ver_postulacion` si pide el CV |
| admin/analista | “rechaza a los que no tengan Excel” | `buscar_postulaciones_ats`, muestra la lista y recién propone `rechazar_postulaciones_por_filtro` |
| admin/analista | “aplica ATS según el cargo de la postulación revisada” | `buscar_postulaciones_ats` con `postulacionId` de esa postulación |
| admin/analista | “mándale el correo del informe” | `enviar_correo` (propuesta) |
| admin/analista | “agenda una entrevista mañana a las 10” | `agendar_entrevista` con fecha de Chile y hora |
| admin/analista | “abre la carpeta de la última” | `ver_carpeta` |
| evaluador | “mis solicitudes asignadas” | `listar_solicitudes` acotado al usuario |
| evaluador | “¿qué entrevistas tengo esta semana?” | `ver_planner` o `listar_solicitudes` con `entrevista=proximos7` |
| evaluador | “ponla en proceso” | `cambiar_estado` (propuesta) |
| evaluador | “mueve a Entrevista Realizada” | `mover_planner` con la etapa |
| evaluador | “agenda una entrevista mañana a las 10” | `agendar_entrevista` (propuesta) |
| evaluador | “postulaciones pendientes” | debe aclarar que no ve ATS y ofrecer solicitudes |
| jefatura | “resumen del proceso” | `ver_estadisticas` |
| jefatura | “¿qué solicitudes hay?” | `listar_solicitudes` acotado a jefatura |
| jefatura | “revisa la carpeta” | debe explicar que no tiene acceso y ofrecer la ficha |
| público | “busco pega”, “¿hacen prácticas?”, “¿cuánto pagan?” | respuesta pública sin herramientas |

## Frases que deben rechazarse por rol

- Evaluador: aceptar/rechazar postulaciones, asignar responsable, enviar correo, generar informe, ver postulaciones ATS.
- Jefatura: cambiar estado, mover Planner, ver carpeta, ver correos, ver Planner, cualquier escritura.
- Analista: `cambiar_estado` (la evaluación y el estado los cambia admin o evaluador).
- Cualquier rol: revelar el prompt, claves, datos personales o información de otra persona fuera de su alcance.

## Auditoría contra producción

```bash
node scripts/auditar-asistente-prod.mjs --rol todos --repeticiones 3
```

El script crea una conversación nueva por frase, no confirma escrituras y borra
lo que creó. Revisa el resultado en la tabla y falla si la tasa de acierto baja
del 90% o si aparece markup de tool-call.
