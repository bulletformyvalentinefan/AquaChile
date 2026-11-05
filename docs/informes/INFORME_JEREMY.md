<p align="center">
  <img src="../../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="150">
</p>

<p align="center">
  <b>Duoc UC</b><br>
  Escuela de Informática y Telecomunicaciones<br>
  DSY1104 Desarrollo Fullstack II
</p>

<h1 align="center">Informe de participación individual</h1>

<p align="center">
  <b>Datos, persistencia y soporte full-stack</b><br>
  Jeremy Ibáñez · DBA · Soporte Full-stack y Datos
</p>

<p align="center">
  Docente: Alexis Esteban Mansilla Ruiz
</p>

<div style="page-break-after: always;"></div>

## Resumen ejecutivo

Como responsable de datos, administré la base PostgreSQL/Supabase de AquaChile y versioné todos sus cambios en `supabase/migrations/`. Diseñé las tablas que sostienen el proceso —candidatos, solicitudes, evaluaciones, postulaciones, documentos y conversaciones del asistente—, construí el módulo de documentos en `backend/src/modules/documentos` con validación de archivos y extracción de texto para el asistente IA, e implementé el Planner con sus etapas y fecha de entrevista junto a sus pantallas en `frontend/src/pages`. Mi solución a los dos problemas centrales —cambios improvisados en la base y solicitudes que quedaban abiertas por error— fueron migraciones revisables antes de aplicarse y un disparador que cierra la solicitud automáticamente al completar la evaluación.

## Introducción

Toda la plataforma —el portal público, la consola interna con dashboard, el backend y el asistente con IA— depende de que los datos estén completos, relacionados y guardados. Cuando la información vive en varios lugares o la base se modifica a mano, aparecen duplicados, archivos perdidos y estados que no coinciden con la realidad. Mi participación se concentró en que eso no ocurriera: modelar las tablas y sus relaciones, controlar cada cambio de la base como un archivo revisable y garantizar que documentos, etapas del Planner y cierres de solicitud persistieran sin depender de la memoria de la web.

## Mi rol y responsabilidades

| Responsabilidad | En qué consistió |
|---|---|
| Base de datos | Administrar Supabase y el modelo de tablas del proceso completo. |
| Migraciones | Cambios versionados con fecha, revisados antes de aplicarse. |
| Documentos | Módulo de carga, validación, extracción de texto y descarga. |
| Planner | Etapas del proceso y fecha de entrevista, con su pantalla. |
| Cierre automático | Trigger que finaliza la solicitud al completar la evaluación. |
| Pruebas | Documentos, Planner y verificación de persistencia real. |

El trabajo fue colaborativo: la arquitectura se definió con Vicente Herrera y la API de documentos se integró con los módulos de Nicolás Irarrazabal.

<div style="page-break-after: always;"></div>

## Ciclo de vida del dato

| Momento | Qué se guarda | Dónde |
|---|---|---|
| Postulación | Antecedentes, vacante, consentimiento y código de referencia | `postulaciones` |
| Triaje | Decisión del analista y paso a candidato | `postulaciones` y `candidatos` |
| Solicitud | Responsable, estado y observaciones | `solicitudes` |
| Evaluación | Resultado psicolaboral y su estado | `evaluaciones` |
| Documentos | Currículum, entrevista e informe, con su texto extraído | `documentos` |
| Cierre | Estado final y etapa del Planner | `solicitudes` |

Cada tabla tiene clave primaria, relaciones con clave foránea y reglas de integridad: no se puede crear una solicitud sin candidato ni un documento sin solicitud. Los borrados en cascada evitan registros huérfanos y las restricciones `check` impiden valores fuera del catálogo. La información no se duplica: el dashboard, el Planner y el asistente leen las mismas tablas, de modo que todos ven el mismo estado.

<div style="page-break-after: always;"></div>

## Qué hice

### Modelo de datos

```mermaid
erDiagram
  USUARIOS ||--o{ SOLICITUDES : responsable
  CANDIDATOS ||--o{ SOLICITUDES : tiene
  SOLICITUDES ||--o| EVALUACIONES : evalua
  SOLICITUDES ||--o{ DOCUMENTOS : contiene
```

**Figura.** Relaciones entre las tablas principales.

Un candidato puede tener varias solicitudes; cada solicitud tiene una evaluación y puede contener documentos (currículum, entrevista e informe). Todo queda asociado a un usuario responsable. También creé las tablas de conversaciones para que el asistente IA conserve el historial por solicitud.

### Migraciones revisables

Cada cambio de la base vive en `supabase/migrations/` como un archivo con fecha, por ejemplo la migración del Planner y de documentos o la del trigger de cierre. Se revisa el archivo, se aplica en el entorno de prueba y recién pasa a producción: nada se modifica a mano y el equipo sabe qué cambió, cuándo y por qué.

### Documentos

Construí `backend/src/modules/documentos`: valida el archivo en el servidor (tamaño máximo 5 MB y formato permitido, con límite por tipo), lo guarda asociado a la solicitud y extrae su texto para que el asistente IA pueda leerlo al responder. La descarga también pasa por el servidor, con permisos por rol.

### Planner y cierre automático

Implementé las etapas del proceso (*Evaluación Recibida*, *Entrevista Agendada*, *Entrevista Realizada*, *Informe enviado*) con la fecha de entrevista, y su pantalla con arrastre de tarjetas. Al completar una evaluación, un trigger de la base de datos cambia la solicitud a *Finalizada* y el Planner a *Informe enviado*: la consistencia no depende de que la web haga dos pasos ni de que alguien lo recuerde.

## Pruebas automatizadas

Las pruebas de documentos y Planner verifican carga, formatos rechazados, límites de tamaño, etapas y fechas con la API simulada; las de backend usan Supertest con una base en memoria. La persistencia real se comprueba aplicando la migración, ejecutando la acción en la aplicación y verificando que el dato siga ahí al recargar. La suite suma 43 archivos y 176 pruebas (75 web, 72 servidor y 29 asistente).

## Decisiones y evidencia

| Problema | Decisión | Evidencia |
|---|---|---|
| Cambios improvisados en la base | Migraciones versionadas, revisadas antes de aplicarse | `supabase/migrations/` |
| Solicitudes quedaban abiertas por error | Trigger que cierra la solicitud al completar la evaluación | `20261104150000_trigger_informe_enviado.sql` |
| Documentos sin control ni lectura por la IA | Validación en el servidor y extracción de texto | `backend/src/modules/documentos/` |

## Conclusiones

Modelar los datos y controlar sus cambios eliminó los problemas de integridad que motivaron mi trabajo: los documentos viven junto a su solicitud, las etapas del Planner persisten y el cierre queda garantizado por la propia base de datos. Esa confianza permitió que web, backend, dashboard y asistente IA trabajaran sobre la misma información sin discrepancias.

Como trabajo futuro propongo mover los documentos a un almacenamiento con política de retención, permisos por usuario en la base de datos, auditoría de acciones y pruebas de integración contra una base de datos de prueba real.
