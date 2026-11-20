# 08 · Datos, tablas y migraciones

> **Objetivo:** definir el modelo de datos de la evolución, compatible con el esquema actual, sin romper lo que ya funciona.

---

## 1. Principios

1. **Aditivo primero.** No se renombra ni se borra una tabla en producción sin migración y backfill.
2. **UUID de punta a punta.**
3. **Timestamps con zona horaria.**
4. **Soft delete** (`archivado_en`, `eliminado_en`) en lugar de borrado físico.
5. **Auditoría inmutable** en tabla separada.
6. **JSONB** solo para datos flexibles (snapshots, metadatos), no para el núcleo.
7. **Índices** en claves de búsqueda y filtros.
8. **RLS** como defensa en profundidad, no como única autorización.
9. **Retención** definida por tabla.
10. **Datos ficticios** en desarrollo y demo.

---

## 2. Esquema actual

| Tabla | Uso |
|---|---|
| `usuarios` | Cuentas y rol |
| `candidatos` | Personas |
| `solicitudes` | Evaluaciones solicitadas |
| `evaluaciones` | Resultado y observaciones |
| `postulaciones` | Formulario público |
| `documentos` | CV, entrevista, informe (metadatos y enlace a SharePoint) |
| `conversaciones` | Hilos de Salmi |
| `conversacion_mensajes` | Mensajes de Salmi |

**Decisión:** se mantiene `solicitudes` como tabla de “procesos” para no romper el código. En la UI se llama **Proceso**. Se le agregan campos en lugar de renombrarla.

---

## 3. Tablas nuevas

### 3.0 Identidad y configuración

#### Extender `usuarios`

| Campo | Tipo | Nota |
|---|---|---|
| `password_hash` | text | argon2/bcrypt; nullable hasta migrar |
| `estado` | text | `activo`, `inactivo`, `bloqueado` |
| `ultimo_acceso` | timestamptz | |
| `mfa_secret` | text | opcional, cifrado |

#### `sesiones`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `usuario_id` | uuid | FK |
| `token_hash` | text | nunca el token plano |
| `expira_en` | timestamptz | |
| `creado_en` | timestamptz | |
| `revocada_en` | timestamptz | |

#### `configuracion`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `clave` | text | unique |
| `valor` | jsonb | sin secretos |
| `actualizado_en` | timestamptz | |

### 3.1 Organización y catálogos

#### `plantas`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `nombre` | text | |
| `ciudad` | text | |
| `region` | text | |
| `activa` | boolean | default true |
| `creado_en` | timestamptz | |
| `actualizado_en` | timestamptz | |

#### `familias_cargo`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `nombre` | text | unique |
| `activa` | boolean | |
| `orden` | int | |

#### `cargos`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `familia_id` | uuid | FK |
| `nombre` | text | |
| `descripcion` | text | |
| `activo` | boolean | |

#### `perfiles_cargo`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `cargo_id` | uuid | FK |
| `version` | int | |
| `descripcion` | text | |
| `competencias` | jsonb | `[{nombre, nivel}]` |
| `bateria` | jsonb | `[{test_id, obligatorio}]` |
| `preguntas` | jsonb | `[{texto, competencia}]` |
| `estado` | text | `borrador`, `aprobado`, `archivado` |
| `aprobado_por` | uuid | FK usuarios |
| `creado_en` | timestamptz | |

**Regla:** un perfil aprobado es inmutable; se versiona.

### 3.2 Requisiciones

#### `requisiciones`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `perfil_id` | uuid | FK |
| `planta_id` | uuid | FK |
| `solicitante_id` | uuid | FK usuarios |
| `responsable_id` | uuid | FK usuarios |
| `headcount` | int | |
| `prioridad` | text | `normal`, `alta`, `urgente` |
| `estado` | text | ver estados |
| `fecha_requerida` | date | |
| `presupuesto` | numeric | opcional |
| `descripcion` | text | |
| `motivo` | text | `reemplazo`, `crecimiento`, `otro` |
| `creado_en` | timestamptz | |
| `actualizado_en` | timestamptz | |
| `cerrado_en` | timestamptz | |

#### `requisicion_aprobaciones`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `requisicion_id` | uuid | FK |
| `aprobador_id` | uuid | FK |
| `decision` | text | `aprobada`, `rechazada`, `devuelta` |
| `comentario` | text | |
| `creado_en` | timestamptz | |

### 3.3 Postulaciones y procesos

#### Extender `postulaciones`

| Campo | Tipo | Nota |
|---|---|---|
| `requisicion_id` | uuid | FK, nullable para postulación espontánea |
| `fuente` | text | `portal`, `referido`, `whatsapp`, `otro` |
| `consentimiento_id` | uuid | FK |
| `codigo` | text | unique |
| `datos_snapshot` | jsonb | copia al postular |
| `knockout` | jsonb | respuestas |
| `estado` | text | `recibida`, `en_triaje`, `aceptada`, `rechazada`, `convertida` |
| `motivo_rechazo` | text | |
| `convertida_en` | timestamptz | |

#### Extender `solicitudes` (concepto “proceso”)

| Campo | Tipo | Nota |
|---|---|---|
| `postulacion_id` | uuid | FK, unique |
| `requisicion_id` | uuid | FK |
| `perfil_id` | uuid | FK |
| `psicologo_id` | uuid | FK usuarios |
| `etapa` | text | `nuevo`, `en_evaluacion`, `en_entrevista`, `en_informe`, `cerrado`, `cancelado` |
| `sla_vence_en` | timestamptz | |
| `cerrado_en` | timestamptz | |

### 3.4 Evaluación

#### `tests`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `proveedor` | text | `interno`, `ebmetrics`, `kokoro`, `otro` |
| `codigo` | text | |
| `nombre` | text | |
| `tipo` | text | `cognitivo`, `personalidad`, `competencia`, `tecnico`, `idioma` |
| `duracion_min` | int | |
| `activo` | boolean | |

#### Extender `evaluaciones`

| Campo | Tipo | Nota |
|---|---|---|
| `psicologo_id` | uuid | FK |
| `estado` | text | `asignada`, `en_progreso`, `completada`, `interpretada` |
| `fecha_asignacion` | timestamptz | |
| `fecha_completada` | timestamptz | |
| `interpretacion` | text | |
| `aprobado_por` | uuid | FK |
| `aprobado_en` | timestamptz | |

#### `evaluacion_tests`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `evaluacion_id` | uuid | FK |
| `test_id` | uuid | FK |
| `estado` | text | `asignado`, `en_progreso`, `completado`, `expirado` |
| `token` | text | unique |
| `asignado_en` | timestamptz | |
| `completado_en` | timestamptz | |
| `resultado` | jsonb | |

#### `resultados_tests`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `evaluacion_test_id` | uuid | FK |
| `puntaje` | numeric | |
| `percentil` | numeric | |
| `interpretacion` | text | |
| `detalle` | jsonb | |
| `creado_en` | timestamptz | |

### 3.5 Entrevistas

#### `entrevistas`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `proceso_id` | uuid | FK solicitudes |
| `entrevistador_id` | uuid | FK |
| `fecha` | timestamptz | |
| `modalidad` | text | `presencial`, `video`, `telefono` |
| `estado` | text | `propuesta`, `agendada`, `realizada`, `no_show`, `cancelada` |
| `lugar` | text | |
| `link` | text | |
| `creado_en` | timestamptz | |

#### `entrevista_preguntas`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `entrevista_id` | uuid | FK |
| `competencia` | text | |
| `texto` | text | |
| `orden` | int | |
| `creado_en` | timestamptz | |

#### `scorecards`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `entrevista_id` | uuid | FK, unique |
| `entrevistador_id` | uuid | FK |
| `comentario` | text | |
| `estado` | text | `borrador`, `completado` |
| `creado_en` | timestamptz | |

#### `scorecard_items`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `scorecard_id` | uuid | FK |
| `competencia` | text | |
| `nivel` | int | 1–5 |
| `evidencia` | text | |

### 3.6 Informes

#### `informes`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `evaluacion_id` | uuid | FK |
| `psicologo_id` | uuid | FK |
| `estado` | text | `borrador`, `en_revision`, `aprobado`, `enviado`, `archivado` |
| `version_actual` | int | |
| `aprobado_por` | uuid | FK |
| `aprobado_en` | timestamptz | |
| `creado_en` | timestamptz | |

#### `informe_versiones`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `informe_id` | uuid | FK |
| `version` | int | |
| `contenido` | jsonb | secciones |
| `pdf_key` | text | storage |
| `creado_por` | uuid | FK |
| `creado_en` | timestamptz | |

#### `decisiones`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `proceso_id` | uuid | FK |
| `resultado` | text | `recomendado`, `con_observaciones`, `no_recomendado` |
| `fundamento` | text | |
| `actor_id` | uuid | FK |
| `creado_en` | timestamptz | |

### 3.7 Documentos

#### Extender `documentos`

| Campo | Tipo | Nota |
|---|---|---|
| `storage_key` | text | nuevo |
| `version` | int | |
| `categoria` | text | `cv`, `descriptor`, `test`, `entrevista`, `informe`, `oferta`, `otro` |
| `retencion_hasta` | date | |
| `checksum` | text | |
| `subido_por` | uuid | FK |
| `acceso` | text | `interno`, `candidato`, `clinico` |

**Migración:** los archivos ya viven en SharePoint; Postgres conserva metadatos, enlace y texto extraído. La columna `contenido` (`bytea`) fue eliminada por `20261119140000_m365_documentos.sql`.

#### `documento_versiones`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `documento_id` | uuid | FK |
| `version` | int | |
| `storage_key` | text | |
| `creado_por` | uuid | FK |
| `creado_en` | timestamptz | |

#### `documento_accesos`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `documento_id` | uuid | FK |
| `usuario_id` | uuid | FK |
| `accion` | text | `ver`, `descargar` |
| `creado_en` | timestamptz | |

### 3.8 Confianza y comunicación

#### `consentimientos`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `candidato_id` | uuid | FK |
| `postulacion_id` | uuid | FK |
| `finalidad` | text | `postulacion`, `tests`, `referencias`, `futuro`, `comunicaciones` |
| `version_texto` | text | |
| `aceptado` | boolean | |
| `evidencia` | jsonb | IP, user agent, timestamp |
| `creado_en` | timestamptz | |
| `revocado_en` | timestamptz | |

#### `eventos_auditoria`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `actor_id` | uuid | FK |
| `accion` | text | `ver`, `crear`, `editar`, `borrar`, `descargar`, `aprobar`, `enviar` |
| `entidad` | text | |
| `entidad_id` | uuid | |
| `antes` | jsonb | |
| `despues` | jsonb | |
| `ip` | text | |
| `user_agent` | text | |
| `creado_en` | timestamptz | |

#### `plantillas_mensaje`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `codigo` | text | unique |
| `asunto` | text | |
| `cuerpo` | text | |
| `canal` | text | `email`, `whatsapp` |
| `activa` | boolean | |

#### `mensajes`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `postulacion_id` | uuid | FK |
| `plantilla_id` | uuid | FK |
| `canal` | text | |
| `destinatario` | text | |
| `estado` | text | `pendiente`, `enviado`, `fallido`, `entregado` |
| `enviado_en` | timestamptz | |
| `error` | text | |

#### `notificaciones`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `usuario_id` | uuid | FK |
| `tipo` | text | |
| `entidad` | text | |
| `entidad_id` | uuid | |
| `leida` | boolean | default false |
| `creado_en` | timestamptz | |

#### `solicitudes_derecho`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `candidato_id` | uuid | FK |
| `tipo` | text | `acceso`, `rectificacion`, `supresion`, `oposicion`, `portabilidad` |
| `estado` | text | `recibida`, `en_proceso`, `respondida`, `rechazada` |
| `detalle` | text | |
| `respuesta` | text | |
| `plazo` | date | |
| `creado_en` | timestamptz | |

#### `politicas_retencion`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `entidad` | text | `documentos`, `postulaciones`, `evaluaciones`, `informes`, `mensajes`, `auditoria` |
| `plazo_meses` | int | |
| `accion` | text | `borrar`, `anonimizar`, `archivar` |
| `activa` | boolean | |
| `creado_en` | timestamptz | |

### 3.9 IA e integraciones

#### `prompts_version`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `caso` | text | |
| `version` | text | |
| `contenido` | text | |
| `activo` | boolean | |
| `creado_en` | timestamptz | |

#### `interacciones_ia`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `usuario_id` | uuid | FK |
| `caso` | text | `resumen_cv`, `preguntas`, `informe`, `faq` |
| `entidad` | text | |
| `entidad_id` | uuid | |
| `prompt_version` | text | |
| `salida` | text | |
| `aprobado` | boolean | |
| `creado_en` | timestamptz | |

#### `integraciones`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `tipo` | text | `email`, `calendar`, `tests`, `storage`, `m365` |
| `estado` | text | `activa`, `inactiva`, `error` |
| `config` | jsonb | sin secretos |
| `ultimo_sync` | timestamptz | |

#### `integracion_eventos`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `integracion_id` | uuid | FK |
| `tipo` | text | |
| `payload` | jsonb | sin secretos |
| `estado` | text | `pendiente`, `hecho`, `error` |
| `creado_en` | timestamptz | |

#### `outbox`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | uuid | PK |
| `tipo` | text | |
| `payload` | jsonb | |
| `estado` | text | `pendiente`, `procesando`, `hecho`, `error` |
| `intentos` | int | |
| `proximo_intento` | timestamptz | |
| `creado_en` | timestamptz | |

---

## 4. Relaciones

```mermaid
erDiagram
  PLANTAS ||--o{ REQUISICIONES : tiene
  PERFILES_CARGO ||--o{ REQUISICIONES : origina
  REQUISICIONES ||--o{ POSTULACIONES : recibe
  CANDIDATOS ||--o{ POSTULACIONES : realiza
  POSTULACIONES ||--|| SOLICITUDES : genera
  SOLICITUDES ||--|| EVALUACIONES : evalua
  EVALUACIONES ||--o{ EVALUACION_TESTS : contiene
  EVALUACION_TESTS ||--|| RESULTADOS_TESTS : produce
  SOLICITUDES ||--o{ ENTREVISTAS : agenda
  ENTREVISTAS ||--|| SCORECARDS : evalua
  EVALUACIONES ||--o{ INFORMES : produce
  INFORMES ||--o{ INFORME_VERSIONES : versiona
  POSTULACIONES ||--o{ DOCUMENTOS : adjunta
  CANDIDATOS ||--o{ CONSENTIMIENTOS : otorga
  CANDIDATOS ||--o{ SOLICITUDES_DERECHO : ejerce
```

---

## 5. Migraciones

### 5.1 Orden

1. Crear catálogos (`plantas`, `familias_cargo`, `cargos`, `perfiles_cargo`).
2. Crear requisiciones y aprobaciones.
3. Extender `postulaciones`.
4. Extender `solicitudes`.
5. Crear tests y evaluación.
6. Crear entrevistas y scorecards.
7. Crear informes y versiones.
8. Extender documentos.
9. Crear consentimientos, auditoría, mensajes, derechos.
10. Crear IA e integraciones.

### 5.2 Reglas

- Cada migración es idempotente cuando sea posible.
- Backfill de datos existentes.
- No borrar columnas hasta que el código nuevo esté estable.
- Probar en staging con copia.
- Backup antes de migrar.
- Rollback documentado.

### 5.3 Backfill

- `postulaciones.requisicion_id` → null (espontánea) o mapear a una requisición genérica.
- `solicitudes.postulacion_id` → null para las existentes; se vinculan cuando se conviertan.
- `solicitudes.etapa` → mapear desde `etapa_planner`.
- `evaluaciones.estado` → mapear desde `Borrador`/`Completada`.
- `documentos.storage_key` → null; se migran a storage en job.

---

## 6. Índices

| Tabla | Índice |
|---|---|
| `requisiciones` | `(estado, planta_id)`, `(responsable_id)` |
| `postulaciones` | `(estado, creado_en)`, `(requisicion_id)`, `(correo)` |
| `solicitudes` | `(estado, etapa)`, `(responsable_id)`, `(psicologo_id)` |
| `evaluaciones` | `(estado, psicologo_id)` |
| `evaluacion_tests` | `(evaluacion_id, estado)` |
| `entrevistas` | `(fecha)`, `(estado)` |
| `informes` | `(estado, psicologo_id)` |
| `documentos` | `(postulacion_id, categoria)` |
| `eventos_auditoria` | `(entidad, entidad_id, creado_en)` |
| `mensajes` | `(postulacion_id, creado_en)` |
| `outbox` | `(estado, proximo_intento)` |

---

## 7. Retención

| Dato | Plazo sugerido | Acción |
|---|---|---|
| CV no seleccionado | 12 meses | Borrar |
| Postulación cerrada | 24 meses | Anonimizar/borrar |
| Resultados de tests | 24 meses | Borrar |
| Informe psicolaboral | 24–60 meses | Validar con legal |
| Documentos de contratados | Según obligación laboral | Archivar |
| Consentimientos | Duración + 2 años | Archivar |
| Mensajes | 24 meses | Borrar |
| Interacciones IA | 90 días | Borrar |
| Auditoría | 36 meses | Archivar |

**Regla:** los plazos son referenciales y deben validarse con legal. La empresa define y justifica.

---

## 8. Seed

Datos ficticios mínimos:
- 1 admin, 1 analista, 1 psicólogo, 1 jefatura.
- 2 plantas.
- 3 familias.
- 3 cargos.
- 3 perfiles.
- 3 requisiciones.
- 6 candidatos.
- 6 postulaciones.
- 3 procesos.
- 3 evaluaciones.
- 2 entrevistas.
- 2 informes.
- Documentos ficticios.

**Regla:** nada de PII real; nombres y correos de prueba.

---

## 9. Lo que no se agrega ahora

- Multi-tenant (`organizacion_id` global).
- Facturación.
- Nómina.
- Onboarding completo.
- Data warehouse.
- Event sourcing completo.
- Graph/SharePoint.

---

## 10. Criterios de aceptación

- [ ] Las migraciones corren en staging sin errores.
- [ ] El backfill deja datos consistentes.
- [ ] Las tablas nuevas tienen índices.
- [ ] Las relaciones tienen FK y `on delete` definido.
- [ ] La retención está documentada.
- [ ] El seed permite demo completa.
- [ ] No se rompe el esquema actual.
- [ ] RLS y permisos están definidos.
