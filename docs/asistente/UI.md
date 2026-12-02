# Asistente Salmi — interfaz del agente

> Estado: especificación para la rama `feat/agente-salmi` (2026-11-23).
> Aplica al workspace interno `/asistente` y al widget interno del dashboard.

## 1. Alcance y piezas

La UI del agente no es un chat de texto: cada respuesta puede traer
**herramientas ejecutadas** y **propuestas de escritura** que el usuario debe
confirmar. La interfaz separa esos tres niveles y nunca ejecuta nada por el
texto de la respuesta.

| Pieza | Archivo | Rol |
|---|---|---|
| Workspace | `frontend/src/pages/AsistentePage.tsx` | Historial, hilo activo, contexto y resolución de propuestas |
| Widget flotante | `frontend/src/components/asistente/AsistenteWidget.tsx` | Chat interno/público y acceso rápido desde cualquier página |
| Contexto | `frontend/src/components/asistente/AsistenteContexto.tsx` | Comparte `solicitudId`/`candidatoId` sin datos crudos |
| Avatar | `frontend/src/components/asistente/SalmiAvatar.tsx` | Identidad visual de Salmi |
| Estado del chat | `frontend/src/components/asistente/useAsistente.ts` | Mensajes, envío, fallback y `sessionStorage` |
| Tipos | `frontend/src/lib/tiposAsistente.ts` | Contrato de conversaciones, mensajes y acciones |
| Lectura de resultados | `frontend/src/lib/resultadosAsistente.ts` | Vistas tipadas y tolerantes a `unknown` para cada herramienta |
| Tarjeta de resultado | `frontend/src/components/asistente/DatosHerramienta.tsx` | Render por herramienta con tablas, chips y enlaces |
| Traza de herramientas | `frontend/src/components/asistente/TrazaHerramientas.tsx` | Timeline colapsable de lo que ejecutó Salmi |
| Tarjeta de propuesta | `frontend/src/components/asistente/PropuestaCard.tsx` | Resumen, chips, Permitir/Denegar y estados |
| Sugerencias | `frontend/src/components/asistente/SugerenciasChat.tsx` | Chips de arranque con entrada escalonada |
| Identidad | `frontend/src/components/asistente/IdentidadChip.tsx` | Avatar, nombre y rol del usuario |
| Composer | `frontend/src/pages/AsistentePage.tsx` | Textarea, envío y estados |

Reglas de dependencia:

- La UI **no** importa el backend ni interpreta el JSON a mano. Todo resultado
  pasa por `leerFicha`, `leerPostulaciones`, `leerCarpeta`,
  `leerBusquedaPersona`, `leerCorreos`, `leerPlanner` o `leerEstadisticas`.
- Si un lector devuelve `null`, se muestra el resumen textual del mensaje y no
  se inventan campos.
- Los datos de herramientas llegan en `mensaje.metadata.resultados`; las
  propuestas en `mensaje.metadata.propuesta`; su estado en
  `mensaje.metadata.propuestaEstado`.

## 2. Jerarquía visual

```
Card Conversaciones (280 px, solo escritorio)
├── + Nuevo chat (chat general / buscar persona)
├── búsqueda + filtro + grupos por fecha
└── fila: título, fecha, tipo, último mensaje y menú ⋯

Section hilo (flex-1)
├── header: toggle historial · título · chip de contexto · identidad · menú ⋯
├── mensajes (scroll)
│   ├── usuario → burbuja derecha
│   └── Salmi → avatar + Markdown + datos + actividad + propuesta + sugerencias
├── indicador "Salmi está pensando…"
└── Composer: textarea + enviar
```

- El contexto vive en un chip del header; no hay columna lateral.
- El hilo activo se guarda en `sessionStorage` y la URL queda limpia (`/asistente`),
  sin IDs de conversación. Los enlaces antiguos con `?c=` se aceptan una vez y se limpian.
- El borrador sin enviar se guarda por usuario e hilo en `sessionStorage`; al volver
  a `/asistente` se retoma el texto y, si era un chat nuevo, también su contexto.
- El contexto desde una ficha viaja en el estado de navegación, no en la URL.
- El historial se oculta con el icono de panel y el hilo ocupa el ancho.
- En móvil hay una sola columna: el historial queda arriba y el hilo ocupa el ancho.
- Las tablas de herramienta usan todo el ancho interno con scroll horizontal propio.

### Acciones del chat

- El menú `⋯` del header y de cada fila ofrece **Renombrar** y **Eliminar**.
- **Eliminar** pide confirmación y borra conversación, mensajes y propuestas.
  No existe “Archivar” en la interfaz.
- **Nuevo chat** ofrece chat general o buscar una persona. La bandeja de
  postulaciones se consulta desde el chat general; los hilos antiguos de
  “Nuevas postulaciones” se muestran como generales.
- El chip de contexto permite abrir un chat general o buscar una persona; el
  contexto no se cambia a la fuerza en un hilo abierto.

### Sugerencias

- La bienvenida muestra sugerencias según el contexto.
- Cada respuesta del agente puede traer `metadata.sugerencias` y se muestran
  debajo del último mensaje; al elegirlas se envían como nuevo mensaje.

## 3. Estados

| Estado | Señal visual | Comportamiento |
|---|---|---|
| Sin conversación | `Empty` con título y dos botones | Ofrece nueva conversación o abrir desde Archivos |
| Hilo vacío | Texto de bienvenida + sugerencias | Sugerencias adaptadas a general o contexto |
| Enviando | Burbuja con tres puntos y “Salmi está pensando…” | Composer deshabilitado; el mensaje optimista del usuario ya está visible |
| Respuesta | Burbuja con Markdown | Auto-scroll al final |
| Herramienta ok | Tarjeta neutra con nombre y resumen | Colapsada por defecto si hay más de una |
| Herramienta error | Tarjeta con borde `danger` y resumen | No bloquea el resto del mensaje |
| Propuesta pendiente | Tarjeta destacada con chip “Pendiente” | Muestra Permitir/Denegar y cuenta regresiva |
| Propuesta ejecutada | Chip “Ejecutada” + resultado | Botones desaparecen |
| Propuesta cancelada | Chip “Cancelada” | Botones desaparecen |
| Propuesta expirada | Chip “Expirada” + microcopy | Sin botones; explica que debe pedirse de nuevo |
| Error de red | `Alert tone="err"` sobre el hilo | Mantiene el historial y permite reintentar escribiendo |
| Límite 429 / caída 503 | Mensaje de fallback del backend | `aviso` visible en la burbuja; no se pierde el hilo |

Reglas de estado:

- `resolviendo` es por `accionId`; solo se deshabilitan los botones de esa
  tarjeta.
- Una propuesta es accionable solo si `estado === 'propuesta'`, no tiene
  `propuestaEstado` y sigue en `detalle.acciones`.
- Tras confirmar o denegar, la tarjeta cambia de estado de inmediato y el
  mensaje nuevo del asistente se agrega al final.
- La UI no reintenta una escritura automáticamente.

## 4. Botones Permitir / Denegar

| Aspecto | Permitir | Denegar |
|---|---|---|
| Jerarquía | Botón primario (`Button`) | Secundario (`variant="ghost"`) |
| Texto | “Permitir” | “Denegar” |
| Acción | `confirmarAccion(conversacionId, accionId)` | `cancelarAccion(conversacionId, accionId)` |
| Estado ocupado | Ambos deshabilitados, texto “Permitiendo…” / “Denegando…” | Igual |
| Éxito | Chip “Ejecutada”, se muestra el resultado | Chip “Cancelada” |
| Error | `Alert` superior; la tarjeta vuelve a “Pendiente” | Igual |
| Expiración | Chip “Expirada”; se ocultan ambos botones | Igual |

- El detalle técnico (`JSON.stringify(detalle)`) va en un bloque monoespaciado
  pequeño, colapsado o con scroll, nunca como texto principal.
- El resumen en lenguaje natural es el encabezado de la tarjeta.
- Para acciones destructivas o de envío externo (correo, entrevista, rechazo),
  el resumen debe nombrar a la persona y el efecto concreto.
- Nunca se muestran ambos botones si la acción ya fue resuelta o expiró.

## 5. Presentación por herramienta

Cada lector de `resultadosAsistente.ts` entrega datos ya normalizados. La
tarjeta debe degradar a texto si el lector devuelve `null`.

| Herramienta | Lector | Presentación |
|---|---|---|
| `ver_ficha` | `leerFicha` | Cabecera con nombre, cargo, familia, correo y teléfono; chips de estado; lista de solicitudes (estado/etapa/responsable/fecha); evaluaciones con resultado; documentos con enlace; bloque “Próxima acción” |
| `listar_postulaciones` | `leerPostulaciones` | Contador y tabla/lista: nombre, cargo, estado, fecha, CV. Estado como chip; sin datos sensibles innecesarios |
| `ver_carpeta` | `leerCarpeta` | Ruta y enlace a SharePoint; archivos con icono carpeta/archivo, tamaño legible y enlace; documentos vinculados |
| `buscar_persona` | `leerBusquedaPersona` | Lista de personas: nombre, correo, cargo, estado y etapa; cada fila enlaza a la ficha si hay `solicitudId` |
| `ver_correos` | `leerCorreos` | Lista: destinatario, plantilla legible, estado, entrega, fecha; error de entrega en `danger` |
| `ver_planner` | `leerPlanner` | Columnas del tablero (`buckets`) con tarjetas: candidato, cargo, porcentaje, vencimiento y enlace; scroll horizontal en móvil |
| `ver_estadisticas` | `leerEstadisticas` | Según `alcance`: global (6 indicadores), asignado (4), jefatura (4 + tabla de requisiciones). Números grandes, etiqueta pequeña |

Reglas comunes:

- Fechas con el helper existente de `lib/fechas.ts`; no mostrar ISO crudo.
- Vacíos explícitos: “Sin solicitudes”, “Sin documentos”, “No se encontraron
  personas”, “Sin correos”, “Tablero sin tareas”.
- Enlaces externos con `target="_blank"` y `rel="noreferrer"`.
- No mostrar correo/teléfono fuera de fichas internas autorizadas.
- La tarjeta conserva el `resumen` de `TrazaHerramienta` aunque los datos no se
  puedan interpretar. La traza “Herramientas usadas” se oculta cuando la
  herramienta ya tiene tarjeta de resultados; se mantiene para propuestas y
  errores.

## 6. Animaciones

Tokens definidos en `frontend/src/index.css`:

| Token | Uso |
|---|---|
| `animate-fade-up` | Entrada de mensajes nuevos y tarjetas de resultado |
| `animate-pop-in` | Aparición de la tarjeta de propuesta y del chip de estado |
| `animate-shimmer` | Placeholder mientras se resuelve una herramienta o acción |
| `animate-pulse-soft` | Punto de contexto activo |

Reglas:

- Una animación por elemento y por aparición; no animar en cada re-render.
- El indicador de “pensando” usa los tres puntos con `animation-delay` escalonado.
- `prefers-reduced-motion` ya desactiva las animaciones globalmente; no agregar
  animaciones por JavaScript.
- El cambio de estado de una propuesta puede acompañarse de `pop-in`, pero el
  texto debe ser visible aunque la animación no corra.

## 7. Accesibilidad

- El contenedor de mensajes usa `aria-live="polite"` y `aria-busy={enviando}`.
- Cada tarjeta de herramienta es un `details`/`summary` o botón con
  `aria-expanded`; su título incluye el nombre de la herramienta.
- Los botones Permitir/Denegar tienen nombre accesible que incluye el resumen:
  `Permitir: Cambiar estado de Ana Pérez`.
- El estado de una propuesta no depende solo del color: siempre hay texto
  (“Pendiente”, “Ejecutada”, “Cancelada”, “Expirada”).
- El foco vuelve al botón que abrió un panel al cerrarlo.
- `Escape` cierra el widget flotante.
- Contraste mínimo AA sobre `paper`, `surface` e `ink`.
- Las tablas usan `th` con `scope="col"`; en móvil se convierten en listas de
  definición, no en tablas aplastadas.
- Los iconos son decorativos (`aria-hidden`) y siempre van acompañados de texto.

## 8. Responsive

| Ancho | Comportamiento |
|---|---|
| `< 640 px` | Widget a pantalla casi completa (`left-3 right-3`, alto `calc(100vh - 2rem)`); hilo único; historial colapsado; tarjetas apiladas |
| `640–1023 px` | Widget de 390 px; workspace en una columna |
| `≥ 1024 px` | Sidebar de historial + hilo (2 columnas); widget flotante de 390 px |
| Modo ampliado | Se oculta el historial; el hilo ocupa el ancho |

- El composer mantiene el textarea visible con teclado móvil abierto.
- Las tablas de herramienta tienen `overflow-x-auto` y una pista visual de scroll.
- Los botones de propuesta se apilan si el resumen es largo, sin cortar texto.

## 9. Microcopy

| Situación | Texto |
|---|---|
| Pensando | “Salmi está pensando…” |
| Propuesta | “Acción propuesta” |
| Pendiente | “Pendiente” |
| Confirmar | “Permitir” |
| Cancelar | “Denegar” |
| En curso | “Permitiendo…”, “Denegando…” |
| Ejecutada | “Ejecutada” |
| Cancelada | “Cancelada” |
| Expirada | “Expirada” |
| Aviso de expiración | “Esta acción expiró. Pídesela de nuevo a Salmi.” |
| Sin herramientas | “Sin herramientas ejecutadas.” |
| Error de herramienta | “No se pudo leer el resultado. Revisa la ficha directamente.” |
| Fallback 429 | “Límite de uso alcanzado.” |
| Fallback 503 | “Asistente no disponible.” |
| Vacío de historial | “Aún no hay conversaciones.” |
| Vacío de búsqueda | “No hay conversaciones que coincidan.” |

Tono: breve, directo y en segunda persona. No usar “lo siento”, “como IA” ni
promesas de contratación. Las acciones siempre se describen por su efecto.

## 10. Errores y expiración

- **Error de lectura de herramienta:** la tarjeta muestra el resumen y un
  mensaje sobrio; el hilo continúa.
- **Error al confirmar:** se mantiene la propuesta pendiente, se muestra el
  error arriba y se permite reintentar. Si el backend responde que expiró, el
  estado pasa a “Expirada” y se ocultan los botones.
- **Expiración:** se calcula contra `expiraEn`; si la fecha ya pasó al renderizar,
  la tarjeta nace como “Expirada”. No se usa un temporizador que mute el estado
  sin intervención del usuario.
- **Respuesta duplicada:** si el hilo cambió mientras se resolvía, se descarta la
  respuesta y no se contamina otra conversación.
- **Sesión vencida:** el error de API se muestra arriba; el historial local no se
  borra.
- **429/503 al enviar:** se agrega un mensaje de fallback determinístico con
  `aviso`, igual que en `useAsistente.ts`.

## 11. Criterios de aceptación

- [ ] Un resultado válido de cada una de las 7 herramientas se renderiza con su
      tarjeta específica y sin lanzar excepciones.
- [ ] Un resultado `null`, `""`, `{}` o con listas de tipo incorrecto no rompe el
      hilo; cae al resumen textual.
- [ ] Las listas vacías muestran el vacío explícito correspondiente.
- [ ] Una propuesta pendiente muestra resumen, detalle y ambos botones.
- [ ] “Permitir” ejecuta una sola vez y deja la tarjeta en “Ejecutada”.
- [ ] “Denegar” deja la tarjeta en “Cancelada” sin ejecutar la acción.
- [ ] Una propuesta expirada no muestra botones y explica cómo reintentar.
- [ ] Durante la resolución solo se deshabilita la tarjeta afectada.
- [ ] El hilo hace auto-scroll al llegar un mensaje o al enviar.
- [ ] `aria-live`, `aria-busy`, foco y textos de estado están presentes.
- [ ] En 360 px no hay scroll horizontal de página; solo dentro de tablas.
- [ ] Con `prefers-reduced-motion` no se ejecutan fade-up, pop-in ni shimmer.
- [ ] Los lectores de `resultadosAsistente.ts` tienen pruebas de caso válido,
      vacío y basura.
- [ ] Ningún componente importa `any` ni accede a `Record<string, unknown>` sin
      pasar por los lectores.
