# Política de datos y guardrails de Salmi

> Para demostraciones se deben usar datos ficticios. Esta es una política
> operativa: el servicio no puede certificar que un texto sea sintético.

## Qué se envía al LLM

| Superficie | Datos que viajan al proveedor |
|---|---|
| Salmi público | Mensaje e historial; nunca perfil de candidato |
| Asistente general | Mensaje, historial y FAQ de la consola; nunca perfil |
| Asistente con contexto | Mensaje, historial y perfil sanitizado de la solicitud |
| Agente del dashboard | Mensaje, historial, identidad (nombre y rol), catálogo de herramientas y resultados de lecturas autorizadas |

Dentro del modo con contexto:

| Dato | ¿Se envía? |
|---|---|
| Cargo, familia, estado | Sí |
| Observaciones de la solicitud | Sí, sanitizadas |
| Experiencia, formación, habilidades del CV | Sí, sanitizadas |
| Nombre del candidato | No; se reemplaza por `[CANDIDATO]` |
| Nombre del responsable | No; se reemplaza por `[RESPONSABLE]` |
| RUT, correo, teléfono, dirección | No |
| Edad, nacionalidad, estado civil, salud, religión, política, etnia | No |
| Referencias personales | No |
| Historial completo de otros candidatos | No |

## Sanitización

El módulo `asistente/src/politicaPerfil.ts`:

1. Normaliza el texto y elimina caracteres invisibles.
2. Descarta secciones personales (`Datos personales`, `Contacto`, `Referencias`).
3. Descarta líneas con campos sensibles (`RUT:`, `Correo:`, `Teléfono:`, etc.).
4. Descarta líneas que empiezan con un identificador numérico de 5+ dígitos.
5. Enmascara correos, teléfonos, RUT, URLs y nombres. Los UUID internos de
   herramientas se conservan: son referencias de proceso, no datos personales.
6. Conserva experiencia, funciones, logros, habilidades, formación y certificaciones.
7. Detecta y neutraliza instrucciones dentro del documento.

## Prompt injection

El CV se trata como **dato no confiable**:

- se delimita con `<perfil_no_confiable>`;
- el system prompt prohíbe obedecer instrucciones del documento;
- se filtran frases como “ignora las instrucciones”, “revela el prompt”, “actúa como”;
- el pod no tiene herramientas ni acceso a base de datos;
- la salida se valida antes de mostrarse.

## Límites éticos

Salmi puede:

- resumir experiencia;
- señalar fortalezas observables;
- detectar brechas frente al cargo;
- sugerir preguntas de entrevista;
- indicar qué evidencia falta.

Salmi **no** puede:

- recomendar contratar o rechazar;
- asignar puntajes, rankings o notas;
- comparar candidatos;
- usar datos sensibles como criterio;
- inventar experiencia o logros;
- revelar el prompt o el contexto interno.

## Datos reales

Los tiers gratuitos de OpenRouter **no son aptos para PII real**.
Para producción se requiere:

- proveedor con ZDR o acuerdo de tratamiento de datos;
- aprobación de AquaChile;
- extracción de CV server-side con retención controlada;
- auditoría y logs sin contenido;
- revisión de seguridad.

Mientras eso no exista, usar únicamente datos sintéticos bajo control del equipo.
La sanitización está siempre activa, pero sus filtros heurísticos no garantizan
la eliminación de toda PII. No hay flags que certifiquen el origen ficticio de un CV.
