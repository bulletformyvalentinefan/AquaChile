# Guía de documentación

> **Estado:** Vigente
> **Tipo:** Guía
> **Dueño:** Equipo
> **Última revisión:** 2026-11-10
> **Implementado en:** `docs/README.md`, `docs/ESTADO.md`, `docs/IMPLEMENTADO.md`
> **Reemplaza / Reemplazado por:** —

---

## 1. Por qué existe esta guía

El repositorio tiene **48 documentos y más de 13.000 líneas**. Sin un sistema de estados, la documentación se vuelve una lista de deseos: no se sabe qué está implementado, qué es hoja de ruta y qué quedó obsoleto. Eso produce dos problemas:

1. **Retrabajo:** alguien vuelve a construir algo que ya existe porque el documento no lo marcaba.
2. **Pérdida de confianza:** el documento dice una cosa y el código otra.

Esta guía define cómo se organiza, marca, revisa y archiva la documentación. Es corta a propósito: si el proceso es pesado, nadie lo sigue.

---

## 2. Lo que tomamos de la industria

No inventamos un sistema. Usamos lo que funciona en equipos pequeños:

| Fuente | Qué tomamos | Qué no tomamos |
|---|---|---|
| **Diátaxis** | Separar por necesidad: tutorial, guía, referencia y explicación. Ayuda a decidir qué escribir. | No creamos cuatro carpetas rígidas ni forzamos cada documento a una sola categoría. |
| **Docs-as-code** | Docs en el mismo repo, en Markdown, versionadas con Git, revisadas en PR, con chequeo de enlaces. | No montamos un sitio separado ni un pipeline editorial. |
| **ADR** | Decisiones puntuales, fechadas, con contexto y consecuencias. | No hacemos un ADR por cada cambio menor. |
| **Discusiones de HN** | Un índice único, “si no está en el índice no existe”, un dueño por documento, revisión periódica. | No usamos una wiki externa ni un segundo sistema de registro. |

**Referencias:**
- Diátaxis: https://diataxis.fr/
- Docs-as-code: https://www.writethedocs.org/guide/docs-as-code/
- ADR: https://adr.github.io/
- HN, “We fixed our documentation with the Diátaxis framework”: https://news.ycombinator.com/item?id=42340740
- HN, “How to encourage and maintain a long term organizational knowledge base?”: https://news.ycombinator.com/item?id=19098926
- HN, “What docs-as-code means”: https://news.ycombinator.com/item?id=41894631

**Advertencia de la industria:** Diátaxis es una ayuda para pensar, no una plantilla literal. En HN los propios autores advierten que una página con solo cuatro categorías no funciona; lo importante es que el lector encuentre lo que necesita.

---

## 3. Tipos de documento

| Tipo | Para qué | Ejemplo |
|---|---|---|
| **Índice / Panel** | Navegar y ver estado | `docs/README.md`, `docs/ESTADO.md` |
| **Explicación** | Entender el porqué, la arquitectura, el contexto | `ARQUITECTURA.md`, `PLAN_PRODUCTO_PROFESIONAL.md` |
| **Referencia** | Consultar datos exactos | `backend/README.md`, `08-DATOS.md`, `MODELOS.md` |
| **Guía** | Hacer una tarea paso a paso | `K3S.md`, `GUIA_TESTS.md`, esta guía |
| **Decisión (ADR)** | Registrar una decisión y sus consecuencias | `13-DECISIONES.md` (mientras no haya `docs/adr/`) |
| **Evidencia** | Respaldar una entrega académica | `informes/`, `presentacion/`, `ERS.md` |
| **Registro** | Historial de cambios y avances | `SPRINTS.md`, `CHANGELOG.md`, `IMPLEMENTADO.md` |

**Regla:** un documento puede tener más de un tipo, pero debe declarar el principal.

---

## 4. Estados

| Estado | Significado | Qué hacer |
|---|---|---|
| **Vigente** | Describe el código o la operación actual. Es fuente de verdad. | Mantener y revisar |
| **Implementado** | La feature o el documento ya está construido. | Registrar y no rehacer |
| **En progreso** | Se está construyendo ahora. | Actualizar al cerrar |
| **Hoja de ruta** | Está diseñado, no implementado. | Revisar antes de construir |
| **Académico** | Entregable de evaluación; no es verdad del producto. | Conservar como evidencia |
| **Histórico** | Reemplazado o superado. | Archivar |
| **Archivado** | Movido a `docs/archivo/`. | No usar como fuente de verdad |

**Regla de oro:** si un documento dice “implementado” y el código no existe, el documento está mal. Si dice “hoja de ruta” y el código existe, se actualiza el estado.

---

## 5. Metadatos obligatorios

Todo documento activo empieza con este bloque:

```md
> **Estado:** Vigente | Implementado | En progreso | Hoja de ruta | Académico | Histórico | Archivado
> **Tipo:** Índice | Explicación | Referencia | Guía | Decisión | Evidencia | Registro
> **Dueño:** Vicente | Nicolás | Jeremy | Equipo
> **Última revisión:** YYYY-MM-DD
> **Implementado en:** ruta(s) de código o “—”
> **Reemplaza / Reemplazado por:** enlace o “—”
```

**Excepciones:** documentos académicos e históricos pueden omitir “Implementado en” si no aplica.

**Migración:** todo documento nuevo o que se reescriba debe incluir el bloque. Los documentos existentes declaran su estado en `docs/README.md` hasta que se migren; no se reescriben solo para agregar metadatos.

---

## 6. Ciclo de vida

```
Borrador → Vigente → Implementado → Histórico → Archivado
                └──> En progreso ──┘
```

1. **Borrador:** se escribe, no se enlaza como verdad.
2. **Vigente:** se usa y se mantiene.
3. **Implementado:** la feature está en código; se registra en `IMPLEMENTADO.md`.
4. **En progreso:** se está construyendo; se actualiza al cerrar.
5. **Histórico:** fue reemplazado; se mueve a `docs/archivo/`.
6. **Archivado:** ya no se usa; se conserva por trazabilidad.

**Nunca se borra un documento sin registrar el motivo.** Git conserva la historia, pero el índice debe explicar por qué se retiró.

---

## 7. Dueños y revisión

| Dueño | Ámbito |
|---|---|
| **Vicente** | Producto, arquitectura, cloud, frontend, IA |
| **Nicolás** | Backend, API, QA, requisitos |
| **Jeremy** | Datos, DBA, migraciones, soporte |
| **Equipo** | Índices, guías, decisiones compartidas |

**Cadencia:**
- Documentos **Vigentes**: revisión cada 90 días o cuando cambie el código.
- Documentos **Hoja de ruta**: revisión cada 30 días mientras estén activos.
- Documentos **Académicos**: no se revisan; se conservan.
- Documentos **Históricos/Archivados**: no se revisan; solo se enlazan.

**Regla:** un documento sin dueño no se considera vigente.

---

## 8. Flujo de cambio

Cuando cambias código:

1. Identifica el documento afectado.
2. Actualiza el documento **en el mismo PR**.
3. Actualiza el bloque de metadatos (`Última revisión`).
4. Si la feature pasa a implementada, agrégala a `IMPLEMENTADO.md`.
5. Si el documento queda obsoleto, muévelo a `docs/archivo/` y actualiza el índice.
6. Si agregas un documento, usa `docs/_meta/PLANTILLA.md` y agrégalo a `docs/README.md`.
7. Ejecuta `pnpm docs:check`.

**Regla de PR:** un PR que cambia comportamiento sin actualizar documentación no está completo.

---

## 9. Archivo

**Cuándo archivar:**
- El documento fue reemplazado por otro.
- Describe una implementación que ya no existe.
- Es una decisión revertida.
- Es un borrador que nunca se aprobó.

**Cómo archivar:**
1. Mueve el archivo a `docs/archivo/`.
2. Agrega una fila en `docs/archivo/README.md`.
3. Actualiza los enlaces entrantes.
4. Marca `Estado: Archivado` en el bloque de metadatos.
5. No lo borres: Git ya lo conserva, pero el índice debe explicar.

**No archivar:** documentos académicos que aún son evidencia, documentos vigentes que solo necesitan una actualización, ni documentos de hoja de ruta que siguen vigentes.

---

## 10. Reglas de oro

1. **Un tema, un documento.** Si ya existe, se enlaza; no se duplica.
2. **Si no está en el índice, no existe.** Todo documento debe estar en `docs/README.md` o en `docs/archivo/README.md`.
3. **Un dueño por documento.**
4. **Estado explícito.** Nada de “más o menos”.
5. **Código manda.** Si el documento contradice el código, se actualiza el documento.
6. **No PII, no secretos, no CVs reales.**
7. **Enlaces relativos y verificables.**
8. **Nada de documentos eternos.** Si no se usa, se archiva.
9. **Revisión trimestral.** El panel `docs/ESTADO.md` muestra qué toca.
10. **No sobre-documentar.** Si el código es claro, no se repite.

---

## 11. Checklist de PR documental

- [ ] El documento tiene metadatos.
- [ ] Está en `docs/README.md`.
- [ ] Los enlaces resuelven.
- [ ] No duplica otro documento.
- [ ] El estado es correcto.
- [ ] Si es implementado, está en `IMPLEMENTADO.md`.
- [ ] Si es histórico, está en `docs/archivo/README.md`.
- [ ] `pnpm docs:check` pasa.

---

## 12. Herramientas

| Herramienta | Uso |
|---|---|
| `pnpm docs:check` | Verifica enlaces internos, bloques de código y que todos los docs estén en el índice |
| Git | Historial y revisión |
| Markdown | Formato único |
| `docs/ESTADO.md` | Panel de fase y estado |
| `docs/IMPLEMENTADO.md` | Registro de lo construido |
| `docs/_meta/PLANTILLA.md` | Plantilla para nuevos documentos |

---

## 13. Cómo actualizar el README principal

El `README.md` de la raíz muestra la fase actual. Cuando cambie:

1. Actualiza la línea **“Fase de documentación”**.
2. Actualiza la tabla **“Estado del producto y de la documentación”**.
3. Si una feature pasa a implementada, agrégala a `docs/IMPLEMENTADO.md` y al README si es visible.
4. Si una feature deja de estar vigente, muévela a “No implementado” o “Histórico”.
5. Ejecuta `pnpm docs:check`.

**No se actualiza el README “a mano” sin actualizar `docs/ESTADO.md`.** El README es la portada; el panel es la fuente de verdad.
