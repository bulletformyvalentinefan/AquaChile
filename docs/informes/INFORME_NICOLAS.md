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
  <b>Backend, validaciones y aseguramiento de calidad</b><br>
  Nicolás Irarrazabal · Desarrollador Backend · QA y Requisitos
</p>

<p align="center">
  Docente: Alexis Esteban Mansilla Ruiz
</p>

<div style="page-break-after: always;"></div>

## Resumen ejecutivo

Como desarrollador backend y responsable de calidad, construí la base del servidor de AquaChile sobre Express y TypeScript, organizada por módulos en `backend/src/modules`: solicitudes, candidatos, evaluaciones, postulaciones, documentos, dashboard, usuarios y asistente. Implementé el módulo de solicitudes con su modelo de estados, el middleware de sesión y roles que protege cada ruta, y las validaciones compartidas en `frontend/src/lib/validaciones.ts`, que se aplican en la web y en el servidor. Mi solución a los dos problemas centrales del proceso —estados inconsistentes y acciones sin permiso— fue una matriz de transiciones validada en el servidor y verificación de rol en cada endpoint, respaldadas por 72 pruebas del backend que detectaban regresiones antes de cada entrega.

## Introducción

Una plataforma de reclutamiento no falla por la pantalla: falla cuando dos personas cambian el estado de una solicitud al mismo tiempo, cuando un evaluador edita lo que le corresponde a un analista o cuando se guarda un candidato sin correo. Esas reglas de negocio son trabajo de backend, y eran el cuello de botella del proyecto. Mi participación se concentró en trasladar las reglas del proceso de evaluación psicolaboral a código verificable: transiciones de estado, permisos por rol, validaciones de datos y una batería de pruebas que respalde cada cambio.

## Mi rol y responsabilidades

| Responsabilidad | En qué consistió |
|---|---|
| Base del backend | Configurar Express, TypeScript y la conexión a PostgreSQL. |
| API de solicitudes | Rutas, servicio y repositorio para crear, consultar y cambiar estados. |
| Sesión y permisos | Middleware `exigirSesion` y `exigirRol` en las rutas internas. |
| Validaciones | Reglas de candidato, solicitud, evaluación y postulación en dos capas. |
| Protección del servidor | Rate limiting y confianza de proxies configurados. |
| Pruebas y CI | Matriz de transiciones y jobs automáticos de pruebas. |

El trabajo fue colaborativo: la arquitectura se definió con Vicente Herrera y la persistencia y las migraciones se validaron con Jeremy Ibáñez.

<div style="page-break-after: always;"></div>

## Roles y permisos

| Rol | Qué puede hacer |
|---|---|
| Postulante | Solo usar el portal público de postulación. |
| Analista | Revisar postulaciones, gestionar candidatos y crear solicitudes. |
| Evaluador | Registrar evaluaciones y cambiar el estado de las solicitudes. |
| Jefatura | Consultar información e indicadores, sin editar. |
| Administrador | Operar todo el sistema. |

Cada ruta del backend declara qué roles pueden usarla. La web oculta las acciones que no corresponden, pero la decisión final siempre la toma el servidor: si no hay sesión responde 401 y, si el rol no está autorizado, responde 403. El usuario se resuelve desde la base de datos a partir de la sesión, nunca desde un dato que envíe el navegador.

Un caso concreto: jefatura puede ver candidatos y solicitudes, pero no crear ni editar; analista puede crear solicitudes y candidatos, pero no registrar evaluaciones; evaluador puede registrar evaluaciones y cambiar estados, pero no editar candidatos. Esa separación impide que una sola persona complete todo el proceso sin control.

<div style="page-break-after: always;"></div>

## Qué hice

### Cómo viaja un pedido

```mermaid
sequenceDiagram
  participant UI as Web (React)
  participant API as Servidor (Express)
  participant DB as Base de datos
  UI->>API: "Quiero ver las solicitudes"
  API->>API: ¿Hay sesión? ¿Tiene permiso?
  API->>DB: Consulta SQL
  DB-->>API: Filas
  API-->>UI: Datos en JSON
```

**Figura.** Recorrido de una petición, desde la pantalla hasta la base de datos.

La web llama a `frontend/src/api`, el servidor resuelve la sesión con el usuario que llega en la cabecera, el servicio aplica las reglas de negocio y el repositorio ejecuta SQL parametrizado. Si algo falla, la pantalla muestra el error con opción de reintentar.

### Modelo de estados y reglas de negocio

Implementé el módulo de solicitudes con su matriz de transiciones: `Pendiente` puede pasar a `En proceso`, una solicitud sin responsable asignado no puede iniciar, y una solicitud `Finalizada` no se edita. Una transición inválida responde 409 y un rol sin permiso recibe 403, siempre verificado en el servidor.

### Sesión y permisos

Creé `backend/src/middleware/sesion.ts` con `exigirSesion` y `exigirRol`. Cada ruta declara sus roles permitidos; la web oculta los botones que no corresponden, pero la decisión real la toma el servidor. Así el rol jefatura queda limitado a consulta incluso si alguien manipula el navegador.

### Validaciones en dos capas

Escribí las reglas en `frontend/src/lib/validaciones.ts` como funciones puras (nombre mínimo, correo válido, celular chileno, familia de cargo) y el backend vuelve a validar con Zod. También configuré el rate limiting del servidor para que el formulario público y el asistente no puedan saturar la API.

## Pruebas automatizadas

Organicé la matriz de pruebas por comportamiento: pruebas de API con Supertest y repositorios en memoria que reemplazan a PostgreSQL, pruebas de componentes con la API simulada y pruebas de lógica pura. La matriz de transiciones cubre los nueve cambios de estado posibles y sus códigos de error; las pruebas de permisos comprueban que cada rol reciba 401 o 403 según corresponda. La suite suma 43 archivos y 176 pruebas (75 web, 72 servidor y 29 asistente), y el CI las ejecuta con cada cambio.

## Decisiones y evidencia

| Problema | Decisión | Evidencia |
|---|---|---|
| Estados inconsistentes al mover solicitudes | Matriz de transiciones validada en el servidor; inválida responde 409 | `solicitudes.test.ts` (9 casos) |
| Acciones realizadas sin permiso | `exigirRol` en cada ruta; la web solo oculta botones | `backend/src/middleware/sesion.ts` |
| Datos incompletos llegaban a la base | Validación en dos capas: web y servidor con Zod | `frontend/src/lib/validaciones.ts` |

## Conclusiones

Trasladar las reglas del proceso a código verificable eliminó los errores de estados inconsistentes y de acciones sin permiso que motivaron mi trabajo. La validación en dos capas y la matriz de transiciones dieron al equipo la confianza para modificar el backend sin temor a romper el flujo de una solicitud.

Como trabajo futuro propongo pruebas del flujo completo de extremo a extremo, permisos por usuario en la base de datos, auditoría de acciones y pruebas de carga del API.
