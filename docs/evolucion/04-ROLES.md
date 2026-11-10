# 04 · Roles y permisos

> **Objetivo:** definir quién puede hacer qué, qué datos ve y cómo se aplica en frontend, backend y base de datos.

---

## 1. Roles actuales

| Código | Etiqueta actual | Alcance actual |
|---|---|---|
| `admin` | Administrador | Todo |
| `analista` | Analista | Triaje, candidatos, solicitudes |
| `evaluador` | Evaluador | Evaluaciones y estados |
| `jefatura` | Jefatura | Consulta y seguimiento |

---

## 2. Roles objetivo

| Código | Etiqueta | Tipo | Alcance |
|---|---|---|---|
| `admin` | Administrador | Interno | Configuración, usuarios, auditoría, todo |
| `analista` | Analista / Reclutador | Interno | Requisiciones, postulaciones, candidatos, procesos, comunicaciones |
| `evaluador` | Psicólogo/a | Interno | Evaluaciones, entrevistas, informes clínicos |
| `jefatura` | Jefatura / Hiring Manager | Interno | Requisiciones propias, candidatos de sus procesos, informe cliente |
| `candidato` | Candidato | Externo | Su postulación, consentimiento, documentos, derechos |
| `auditor` | Auditor | Interno (opcional) | Solo lectura de auditoría y cumplimiento |
| `servicio` | Servicio | Técnico (futuro) | Integraciones y jobs |

**Decisión:** se mantiene el código `evaluador` para no romper la base, pero la etiqueta visible pasa a **“Psicólogo/a”**. Se agrega `candidato`. `auditor` y `servicio` son opcionales y se implementan solo si se necesitan.

---

## 3. Matriz de permisos

Leyenda: ✓ = permitido, ◐ = limitado a lo propio/asignado, — = denegado.

| Acción | admin | analista | evaluador | jefatura | candidato | auditor |
|---|---|---|---|---|---|---|
| Ver panel | ✓ | ✓ | ✓ | ◐ | — | ✓ |
| Crear requisición | ✓ | ✓ | — | ✓ | — | — |
| Aprobar requisición | ✓ | ✓ | — | ◐ | — | — |
| Publicar vacante | ✓ | ✓ | — | — | — | — |
| Ver todas las requisiciones | ✓ | ✓ | — | ◐ | — | ✓ |
| Ver postulaciones | ✓ | ✓ | — | ◐ | — | ✓ |
| Triar postulación | ✓ | ✓ | — | — | — | — |
| Rechazar postulación | ✓ | ✓ | — | — | — | — |
| Ver candidatos | ✓ | ✓ | ◐ | ◐ | — | ✓ |
| Editar candidato | ✓ | ✓ | — | — | — | — |
| Ver expediente | ✓ | ✓ | ◐ | ◐ | — | ✓ |
| Ver evaluación | ✓ | ◐ | ◐ | — | — | ✓ |
| Asignar tests | ✓ | — | ✓ | — | — | — |
| Interpretar evaluación | ✓ | — | ✓ | — | — | — |
| Ver resultados clínicos | ◐ | — | ✓ | — | — | ◐ |
| Agendar entrevista | ✓ | ✓ | ✓ | ◐ | — | — |
| Completar scorecard | ✓ | — | ✓ | ✓ | — | — |
| Crear informe | ✓ | — | ✓ | — | — | — |
| Aprobar informe | ✓ | — | ✓ | — | — | — |
| Ver informe cliente | ✓ | ✓ | ✓ | ◐ | — | ✓ |
| Ver informe clínico | ◐ | — | ✓ | — | — | ◐ |
| Enviar informe | ✓ | ✓ | ✓ | — | — | — |
| Ver dashboard | ✓ | ✓ | ◐ | ◐ | — | ✓ |
| Exportar datos | ✓ | ◐ | ◐ | ◐ | — | ✓ |
| Administrar usuarios | ✓ | — | — | — | — | — |
| Ver auditoría | ✓ | — | — | — | — | ✓ |
| Configurar retención | ✓ | — | — | — | — | — |
| Ver su postulación | — | — | — | — | ✓ | — |
| Ejercer derechos | — | — | — | — | ✓ | — |
| Revocar consentimiento | — | — | — | — | ✓ | — |

**Notas:**
- `admin` no ve contenido clínico por defecto. Ve metadata y auditoría; el contenido clínico requiere rol `evaluador` o autorización explícita.
- `jefatura` ve lo de sus requisiciones/procesos, no toda la empresa.
- `evaluador` ve las evaluaciones asignadas, no todas.
- `auditor` solo lectura; no puede modificar.
- `candidato` solo su expediente, por link tokenizado o cuenta.

---

## 4. Reglas de alcance

### 4.1 Jefatura

- Ve sus requisiciones.
- Ve los candidatos de sus procesos.
- Ve el informe cliente, no el clínico.
- Puede completar scorecard de sus entrevistas.
- No puede triar ni editar candidatos.
- No puede ver datos de otras áreas.

### 4.2 Evaluador / Psicólogo

- Ve las evaluaciones asignadas.
- Puede asignar tests, interpretar y aprobar informes.
- Ve datos clínicos.
- No puede crear requisiciones.
- No puede administrar usuarios.
- No puede ver la auditoría completa.

### 4.3 Analista

- Ve la operación completa del reclutamiento.
- Puede crear requisiciones, triar, editar candidatos, agendar.
- No puede interpretar tests ni aprobar informes clínicos.
- Puede ver el informe cliente.

### 4.4 Admin

- Configura el sistema.
- No interpreta tests.
- No ve contenido clínico sin autorización.
- Ve auditoría y integraciones.
- Puede desactivar usuarios.

### 4.5 Candidato

- Accede a su postulación.
- Ve estado, documentos propios, consentimiento.
- Ejerce derechos.
- No ve notas internas ni datos clínicos.
- No puede modificar su postulación después de enviada (salvo datos de contacto).

---

## 5. Visibilidad de datos

| Dato | admin | analista | evaluador | jefatura | candidato |
|---|---|---|---|---|---|
| Nombre, correo, teléfono | ✓ | ✓ | ✓ | ◐ | ✓ |
| CV | ✓ | ✓ | ✓ | ◐ | ✓ |
| Resultados de tests | ◐ | — | ✓ | — | ◐ |
| Interpretación clínica | ◐ | — | ✓ | — | — |
| Informe cliente | ✓ | ✓ | ✓ | ◐ | ◐ |
| Informe clínico | ◐ | — | ✓ | — | — |
| Notas internas | ✓ | ✓ | ✓ | — | — |
| Auditoría | ✓ | — | — | — | — |
| Consentimiento | ✓ | ✓ | ✓ | — | ✓ |

**Regla:** el acceso a datos clínicos se registra en auditoría. `admin` requiere justificación o rol clínico adicional.

---

## 6. Implementación

### 6.1 Base de datos

- `usuarios.rol` sigue siendo texto con `check`.
- Se agrega `candidato` al `check`.
- Se agrega `estado` (`activo`, `inactivo`, `bloqueado`).
- Se agrega `password_hash`.
- Se agrega `ultimo_acceso`.

### 6.2 Backend

- `exigirSesion`.
- `exigirRol(...roles)`.
- `exigirPermiso(accion, recurso)`.
- `exigirAlcance(usuario, recurso)` para “solo lo propio”.
- `registrarAuditoria(actor, accion, entidad, antes, después)`.

### 6.3 Frontend

- `puede(rol, accion)` para ocultar.
- `puedeVer(usuario, recurso)` para rutas.
- `RutaPrivada` por rol.
- No se confía solo en la UI.

### 6.4 RLS

- `usuarios`: solo admin.
- `candidatos`: analista/admin; jefatura por proceso; evaluador por asignación.
- `evaluaciones`: evaluador asignado/admin metadata.
- `informes`: evaluador/admin/jefatura según versión.
- `documentos`: por permiso y tipo.
- `eventos_auditoria`: admin/auditor.

**Nota:** RLS en Supabase no reemplaza la autorización del backend; se usa como defensa en profundidad.

---

## 7. Migración de roles

| Actual | Nuevo | Acción |
|---|---|---|
| `admin` | `admin` | Sin cambio |
| `analista` | `analista` | Sin cambio |
| `evaluador` | `evaluador` (etiqueta Psicólogo/a) | Sin cambio de código |
| `jefatura` | `jefatura` | Expandir alcance |
| — | `candidato` | Agregar al check y a la UI |
| — | `auditor` | Opcional |
| — | `servicio` | Futuro |

**Compatibilidad:** los datos existentes siguen funcionando. La etiqueta cambia solo en la UI.

---

## 8. Criterios de aceptación

- [ ] Un candidato no puede entrar a rutas internas.
- [ ] Un evaluador no ve evaluaciones no asignadas.
- [ ] Una jefatura no ve candidatos de otra área.
- [ ] Un admin no ve contenido clínico sin autorización.
- [ ] Cada acceso a dato sensible queda auditado.
- [ ] Un usuario desactivado no puede iniciar sesión.
- [ ] La matriz de permisos está cubierta por tests.
- [ ] La UI oculta acciones no permitidas.
- [ ] El backend rechaza aunque la UI falle.
