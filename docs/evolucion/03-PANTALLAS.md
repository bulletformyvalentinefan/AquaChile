# 03 · Pantallas y navegación

> **Objetivo:** inventario completo de pantallas. Qué se mantiene, qué cambia, qué se elimina y qué se agrega. Cada pantalla tiene ruta, rol, propósito, datos y acciones.

---

## 1. Inventario actual

### 1.1 Público

| Ruta | Pantalla | Estado |
|---|---|---|
| `/` | Landing | Cambia |
| `/postular` | Formulario público | Cambia |
| `/login` | Acceso interno | Cambia |
| `*` | 404 | Mantiene |

### 1.2 Interno

| Ruta | Pantalla | Estado |
|---|---|---|
| `/panel` | Inicio / dashboard | Cambia |
| `/postulaciones` | Triaje | Cambia |
| `/candidatos` | Listado | Cambia |
| `/candidatos/nuevo` | Alta manual | Mantiene |
| `/candidatos/:id` | Edición | Cambia a expediente |
| `/solicitudes` | Listado de solicitudes | Se reemplaza por `/procesos` |
| `/solicitudes/nueva` | Nueva solicitud | Se elimina |
| `/solicitudes/:id` | Detalle de solicitud | Se fusiona en expediente |
| `/planner` | Tablero de 4 etapas | Cambia |
| `/estadisticas` | Gráficos | Cambia |
| `/archivos` | Documentos | Cambia |
| `/archivos/:solicitudId` | Documentos por solicitud | Cambia a candidato |
| `/asistente` | Salmi | Cambia |

---

## 2. Inventario objetivo

### 2.1 Público

| Ruta | Pantalla | Estado | Rol | Propósito |
|---|---|---|---|---|
| `/` | Landing | Cambia | Público | Presentar la empresa y las vacantes |
| `/empleos` | Portal de empleo | **Nueva** | Público | Listar y filtrar vacantes |
| `/empleos/:id` | Detalle de vacante | **Nueva** | Público | Explicar el cargo y postular |
| `/postular/:vacanteId` | Postulación | Cambia | Público | Capturar datos, CV y consentimiento |
| `/postular/confirmacion` | Confirmación | **Nueva** | Público | Confirmar recepción y código |
| `/mi-postulacion/:token` | Portal del candidato | **Nueva** | Candidato | Ver estado y documentos |
| `/mi-postulacion/:token/consentimiento` | Consentimiento | **Nueva** | Candidato | Ver/revocar consentimiento |
| `/mi-postulacion/:token/derechos` | Derechos | **Nueva** | Candidato | Solicitar acceso/rectificación/supresión |
| `/login` | Acceso interno | Cambia | Equipo | Iniciar sesión |
| `/recuperar` | Recuperar acceso | **Nueva** | Equipo | Recuperar contraseña |
| `*` | 404 | Mantiene | Público | Error |

### 2.2 Interno

| Ruta | Pantalla | Estado | Rol | Propósito |
|---|---|---|---|---|
| `/panel` | Dashboard | Cambia | Equipo | Ver qué requiere atención |
| `/requisiciones` | Bandeja de requisiciones | **Nueva** | Admin, analista, jefatura | Gestionar vacantes |
| `/requisiciones/nueva` | Nueva requisición | **Nueva** | Jefatura, analista | Pedir una vacante |
| `/requisiciones/:id` | Detalle de requisición | **Nueva** | Admin, analista, jefatura | Aprobar, publicar, cerrar |
| `/requisiciones/:id/perfil` | Perfil de la requisición | **Nueva** | Admin, psicólogo, analista | Definir criterios y batería |
| `/postulaciones` | Bandeja de triaje | Cambia | Analista, admin | Revisar postulaciones |
| `/postulaciones/:id` | Detalle de postulación | **Nueva** | Analista, admin | Decidir y convertir |
| `/candidatos` | Listado | Cambia | Equipo | Buscar candidatos |
| `/candidatos/nuevo` | Alta manual | Mantiene | Analista, admin | Registrar candidato |
| `/candidatos/:id` | **Expediente** | Cambia | Equipo | Ver todo el caso |
| `/candidatos/:id/documentos` | Documentos del expediente | **Nueva** | Equipo | Ver, subir, descargar |
| `/procesos` | Lista de procesos | **Nueva** | Equipo | Reemplaza `/solicitudes` |
| `/procesos/:id` | Detalle de proceso | **Nueva** | Equipo | Ver estado y acciones |
| `/evaluaciones` | Bandeja de evaluación | **Nueva** | Psicólogo, admin | Gestionar evaluaciones |
| `/evaluaciones/:id` | Evaluación | **Nueva** | Psicólogo, admin | Asignar tests, ver resultados |
| `/evaluaciones/:id/aplicar` | Aplicación de tests | **Nueva** | Candidato | Rendir la batería |
| `/evaluaciones/:id/resultados` | Resultados | **Nueva** | Psicólogo, admin | Ver y interpretar |
| `/entrevistas` | Agenda | **Nueva** | Psicólogo, jefatura, analista | Coordinar entrevistas |
| `/entrevistas/:id` | Entrevista | **Nueva** | Psicólogo, jefatura | Kit y scorecard |
| `/informes` | Bandeja de informes | **Nueva** | Psicólogo, admin | Redactar y aprobar |
| `/informes/:id` | Informe | **Nueva** | Psicólogo, jefatura | Ver, aprobar, descargar |
| `/informes/:id/pdf` | PDF del informe | **Nueva** | Psicólogo, jefatura, admin | Descargar versión aprobada |
| `/planner` | Tablero | Cambia | Equipo | Ver etapas y SLA |
| `/estadisticas` | Analítica | Cambia | Admin, jefatura | Ver KPIs y tendencias |
| `/archivos` | Documentos | Cambia | Equipo | Buscar documentos |
| `/asistente` | Salmi | Cambia | Equipo | Asistencia contextual |
| `/administracion` | Inicio de admin | **Nueva** | Admin | Configurar el sistema |
| `/administracion/usuarios` | Usuarios | **Nueva** | Admin | Roles y accesos |
| `/administracion/catalogos` | Catálogos | **Nueva** | Admin | Plantas, familias, cargos |
| `/administracion/perfiles` | Perfiles | **Nueva** | Admin, psicólogo | Perfiles de cargo |
| `/administracion/perfiles/:id` | Detalle de perfil | **Nueva** | Admin, psicólogo | Editar y versionar |
| `/administracion/plantillas` | Plantillas | **Nueva** | Admin | Correos y documentos |
| `/administracion/integraciones` | Integraciones | **Nueva** | Admin | Correo, tests, calendario |
| `/administracion/auditoria` | Auditoría | **Nueva** | Admin, auditor | Ver eventos |
| `/administracion/retencion` | Retención | **Nueva** | Admin | Políticas y purga |

---

## 3. Rutas eliminadas y redirecciones

| Ruta actual | Destino | Motivo |
|---|---|---|
| `/solicitudes` | `/procesos` | El proceso es el objeto operativo |
| `/solicitudes/nueva` | `/requisiciones/nueva` | No se crea una solicitud sin requisición |
| `/solicitudes/:id` | `/candidatos/:id` o `/procesos/:id` | Se fusiona en el expediente |
| `/archivos/:solicitudId` | `/candidatos/:id/documentos` | El documento pertenece al candidato |
| `/postular` | `/empleos` | La postulación requiere vacante |

**Regla:** las rutas viejas redirigen con `Navigate` para no romper enlaces.

---

## 4. Navegación

### 4.1 Sidebar interno

```
Operación
  Panel
  Requisiciones
  Postulaciones
  Procesos
  Planner

Evaluación
  Evaluaciones
  Entrevistas
  Informes

Análisis
  Estadísticas

Sistema
  Administración
  Asistente
```

- Cada sección se muestra según rol.
- En móvil, barra superior con las secciones principales.
- El buscador global busca candidatos, requisiciones y procesos.
- El avatar muestra rol y acceso a cuenta/cerrar sesión.
- Campana de notificaciones (Siguiente).

### 4.2 Portal público

```
Inicio
Empleos
  Detalle
  Postular
Mi postulación (link tokenizado)
Ayuda / Privacidad
```

- Sin login para postular.
- El candidato recibe un link único para ver su estado.
- No se muestra información interna.

---

## 5. Pantallas nuevas: detalle

### 5.1 `/requisiciones`

**Propósito:** ver todas las vacantes y su estado.

**Cabecera:** título, botón “Nueva requisición”, filtros.

**Tabla:**
- Cargo.
- Planta.
- Familia.
- Estado.
- Responsable.
- Fecha requerida.
- Días abiertos.
- Postulaciones.
- Siguiente acción.

**Filtros:** estado, planta, familia, responsable, período.

**Acciones:** ver, aprobar, publicar, cerrar, cancelar.

**Vacío:** “No hay requisiciones. Crea la primera.”

### 5.2 `/requisiciones/:id`

**Propósito:** gestionar una vacante.

**Secciones:**
- Resumen: cargo, planta, headcount, prioridad, fecha, presupuesto.
- Perfil: competencias, batería, preguntas.
- Aprobación: estado, aprobador, comentarios.
- Publicación: estado, link, portal, fecha.
- Postulaciones: conteo y acceso.
- Historial.

**Acciones:** editar, aprobar, rechazar, publicar, cerrar, cancelar.

**Regla:** no se publica sin perfil y aprobación.

### 5.3 `/postulaciones`

**Propósito:** triar rápido.

**Layout:** lista a la izquierda, detalle a la derecha (drawer en móvil).

**Lista:**
- Nombre.
- Vacante.
- Fuente.
- Fecha.
- Estado.
- Score de knockout.
- Responsable.

**Detalle:**
- Datos.
- CV.
- Resumen IA (si existe).
- Knockout.
- Consentimiento.
- Historial.
- Acciones: aceptar, rechazar, pedir info, asignar.

**Regla:** rechazar exige motivo.

### 5.4 `/candidatos/:id` — Expediente

**Propósito:** una vista con todo.

**Cabecera:**
- Nombre.
- Cargo/vacante.
- Estado.
- Responsable.
- SLA.
- Siguiente acción.
- Acciones según rol.

**Secciones (tabs o anclas):**
1. Resumen.
2. Timeline.
3. Postulaciones.
4. Evaluación.
5. Entrevistas.
6. Informe.
7. Documentos.
8. Comunicaciones.
9. Consentimientos.
10. Auditoría (admin).

**Timeline:** eventos ordenados, con actor, fecha y detalle.

**Notas internas:** privadas, con mención.

**Vacío:** “Este candidato aún no tiene evaluación.”

### 5.5 `/evaluaciones`

**Propósito:** bandeja del psicólogo.

**Columnas:** candidato, cargo, perfil, tests, estado, fecha, responsable, siguiente acción.

**Filtros:** estado, cargo, psicólogo, fecha, vencimiento.

**Acciones:** asignar, reenviar, ver resultados, interpretar.

### 5.6 `/evaluaciones/:id`

**Propósito:** aplicar y analizar.

**Secciones:**
- Candidato y perfil.
- Batería asignada.
- Estado de cada test.
- Resultados.
- Interpretación.
- Consentimiento.
- Historial.
- Botón “Generar informe”.

**Regla:** sin consentimiento no se aplica; sin interpretación no se genera informe.

### 5.7 `/entrevistas`

**Propósito:** coordinar sin correos.

**Vistas:** semana y lista.

**Datos:** candidato, cargo, entrevistador, fecha, modalidad, estado, scorecard.

**Acciones:** agendar, reprogramar, cancelar, recordar, completar scorecard.

### 5.8 `/informes`

**Propósito:** bandeja de informes.

**Columnas:** candidato, cargo, psicólogo, estado, versión, fecha, aprobador.

**Acciones:** editar, aprobar, enviar, descargar, archivar.

### 5.9 `/informes/:id`

**Propósito:** redactar y aprobar.

**Layout:**
- Izquierda: editor por secciones.
- Derecha: evidencia (tests, entrevista, notas) y vista previa.
- Cabecera: estado, versión, aprobador.
- Acciones: guardar borrador, aprobar, generar PDF, enviar.

**Regla:** la versión cliente no muestra datos clínicos.

### 5.10 `/panel`

**Propósito:** saber qué requiere atención.

**Bloques:**
- KPIs.
- “Requiere atención”.
- Embudo.
- Tendencia.
- Carga por responsable.
- Accesos rápidos.

Ver [`07-DASHBOARD.md`](07-DASHBOARD.md).

### 5.11 `/administracion`

**Propósito:** configurar sin tocar la base.

**Tarjetas:**
- Usuarios y roles.
- Catálogos.
- Perfiles.
- Plantillas.
- Integraciones.
- Auditoría.
- Retención.

### 5.12 `/mi-postulacion/:token`

**Propósito:** que el candidato vea su estado.

**Secciones:**
- Estado actual.
- Timeline simplificado.
- Próximos pasos.
- Documentos.
- Consentimiento.
- Derechos.
- Contacto.

**Regla:** no muestra notas internas ni datos clínicos.

---

### 5.13 Wireframes textuales

#### Expediente

```
┌────────────────────────────────────────────────────────────────────┐
│ ← Candidatos / Camila Pérez          [En evaluación]   SLA: 3 días │
│ Operaria Planta Calbuco · Responsable: Paula Soto                  │
│ [Abrir evaluación]  [Agendar entrevista]  [Generar informe]        │
├────────────────┬────────────────────────────────┬──────────────────┤
│ Resumen        │ Timeline                       │ Próxima acción   │
│ Datos          │ 10-11  Postulación recibida    │ Asignar test     │
│ Documentos     │ 11-11  Triaje aceptado         │ Vence en 2 días  │
│ Evaluación     │ 12-11  Evaluación asignada     │                  │
│ Entrevista     │ 13-11  Test completado         │ Evidencia: 2/3   │
│ Informe        │ ...                            │                  │
├────────────────┴────────────────────────────────┴──────────────────┤
│ Notas internas                                                     │
│ [Agregar nota...]                                                  │
└────────────────────────────────────────────────────────────────────┘
```

#### Dashboard

```
┌────────────────────────────────────────────────────────────────────┐
│ Panel · Admin              Últimos 30 días ▾   Planta ▾   Exportar │
├─────────────┬─────────────┬─────────────┬─────────────┬────────────┤
│ Abiertas 8  │ Por triar 12│ Evaluac. 5  │ Time-to-hire│ SLA 92%    │
│             │             │             │ 18 días     │            │
├─────────────┴─────────────┴─────────────┴─────────────┴────────────┤
│ Requiere atención                                                  │
│ • 3 postulaciones llevan > 2 días sin triaje                       │
│ • 2 evaluaciones sin asignar                                       │
│ • 1 informe en revisión > 2 días                                   │
├──────────────────────────────────┬─────────────────────────────────┤
│ Embudo                           │ Tendencia mensual               │
│ ██████████ 120                   │      ╭─╮                        │
│ ███████ 80                       │  ╭───╯ ╰──╮                     │
│ ████ 40                          │──╯         ╰──                  │
└──────────────────────────────────┴─────────────────────────────────┘
```

#### Evaluación

```
┌────────────────────────────────────────────────────────────────────┐
│ Evaluación · Camila Pérez         [Completada]      [Interpretar] │
│ Perfil: Operaria Calbuco · Batería: Abili-T + Personali-T         │
├──────────────────────────────────┬─────────────────────────────────┤
│ Tests                            │ Resultados                      │
│ ✓ Abili-T          12 min        │ Cognitivo: 82%                  │
│ ✓ Personali-T      15 min        │ Personalidad: 74%               │
│ ○ Técnica          19 min        │ Técnica: pendiente              │
├──────────────────────────────────┴─────────────────────────────────┤
│ Interpretación del psicólogo                                       │
│ [ texto... ]                                        [Guardar]      │
└────────────────────────────────────────────────────────────────────┘
```

#### Portal del candidato

```
┌──────────────────────────────────────────┐
│ Hola, Camila                             │
│ Postulación: Operaria Planta Calbuco     │
│ Estado: En evaluación                    │
│                                          │
│ ● Postulación recibida                   │
│ ● Revisión de antecedentes               │
│ ○ Evaluación psicolaboral                │
│ ○ Entrevista                             │
│ ○ Resultado                              │
│                                          │
│ [Ver documentos]  [Mis derechos]         │
└──────────────────────────────────────────┘
```

---

## 6. Cambios de layout

### 6.1 Sidebar

- Agrupado por secciones, no una lista plana.
- Colapsable.
- Indicador de pendientes.
- Nombre y rol del usuario.
- Acceso a administración solo para admin.

### 6.2 Topbar

- Buscador global.
- Botón contextual (“Nueva requisición”, “Nueva evaluación”).
- Notificaciones.
- Avatar.

### 6.3 Contenido

- Ancho máximo consistente.
- Cabecera de página con título, subtítulo y acciones.
- Breadcrumbs en detalles.
- Estados vacíos, carga y error.
- Confirmaciones para acciones destructivas.

### 6.4 Móvil

- Sidebar como drawer.
- Tablas como tarjetas.
- Acciones principales fijas abajo.
- Portal del candidato 100% mobile-first.

---

## 7. Estados de UI

| Estado | Qué mostrar |
|---|---|
| **Cargando** | Skeleton, no spinner infinito |
| **Vacío** | Explicación y acción siguiente |
| **Error** | Mensaje humano, código, reintento |
| **Sin permiso** | Explicación y a quién pedir acceso |
| **Sin conexión** | Aviso y reintento |
| **Guardado** | Confirmación discreta, no toast eterno |
| **Acción destructiva** | Confirmación con consecuencia |

---

## 8. Criterios de aceptación de navegación

- [ ] Ninguna ruta interna es accesible sin sesión.
- [ ] Cada rol ve solo las secciones que puede usar.
- [ ] Las rutas viejas redirigen.
- [ ] El candidato no accede a rutas internas.
- [ ] El buscador global encuentra candidato, requisición y proceso.
- [ ] La navegación funciona en 360 px.
- [ ] No hay pantallas huérfanas.
- [ ] Cada pantalla tiene estado vacío y error.
