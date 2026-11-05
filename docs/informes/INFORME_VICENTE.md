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
  <b>Arquitectura, producto y despliegue de AquaChile</b><br>
  Vicente Herrera Solís · Líder Técnico · Arquitecto de Software y Cloud
</p>

<p align="center">
  Docente: Alexis Esteban Mansilla Ruiz
</p>

<div style="page-break-after: always;"></div>

## Resumen ejecutivo

Como líder técnico, definí la arquitectura de AquaChile y su stack: web en React con TypeScript y Tailwind, backend en Express, base de datos PostgreSQL/Supabase y despliegue en un servidor k3s. Estructuré el repositorio en cinco carpetas (`frontend`, `backend`, `asistente`, `supabase`, `k8s`) para que el equipo trabajara en paralelo, construí el portal público de postulaciones, integré el asistente Salmi con respaldo ante fallos de la IA y dejé el producto publicado en `https://aquachile.plop.blog`. Mi solución a los dos riesgos principales —que el equipo se pisara al programar y que la IA expusiera datos sensibles— fue separar el sistema en módulos con contratos claros y aislar el asistente en un pod interno.

## Introducción

Un proyecto de tres personas con alcance amplio —portal público, consola interna, API, base de datos, asistente con IA y despliegue— falla cuando no hay decisiones técnicas firmes: cada quien programa a su manera y nada encaja al final. Mi participación partió por decidir cómo se construye el producto antes de escribir código: qué tecnologías usar, cómo separar las piezas, cómo se publica y cómo se protege el acceso. Este informe describe esas decisiones, el flujo que sigue el sistema y los roles que lo usan.

## Mi rol y responsabilidades

| Responsabilidad | En qué consistió |
|---|---|
| Arquitectura y stack | Elegir React + Vite + TypeScript, Express, PostgreSQL/Supabase y k3s. |
| Estructura del repositorio | Crear las carpetas `frontend`, `backend`, `asistente`, `supabase` y `k8s`. |
| Portal público | Landing, formulario de postulación y revisión interna. |
| Base de datos inicial | Primer esquema de tablas y datos de prueba versionados. |
| Asistente Salmi | Chat interno con IA, reglas de seguridad y respaldo. |
| Despliegue | Publicación continua con imágenes versionadas. |

El backend se construyó con Nicolás Irarrazabal y Jeremy Ibáñez; mi responsabilidad fue la arquitectura, los contratos entre módulos y los módulos base.

<div style="page-break-after: always;"></div>

## Lógica del proceso

```mermaid
flowchart LR
  A[Postulación] --> B[Triaje] --> C[Candidato] --> D[Solicitud] --> E[Evaluación] --> F[Informe]
  D --> G[Documentos]
  E --> H[Planner]
  G --> I[Asistente IA]
  F --> J[Dashboard]
  classDef base fill:#fff,stroke:#333,color:#000;
  classDef aporte fill:#fff,stroke:#000,stroke-width:3px,font-weight:bold,color:#000;
  class B,C,D,E,F,G,H,J base
  class A,I aporte
```

**Figura.** Flujo del proceso; en trazo grueso, las piezas que construí. La arquitectura y el despliegue sostienen toda la cadena.

El sistema sigue el recorrido real de una evaluación psicolaboral:

- **Postulación.** El postulante entra al portal público, elige una vacante, completa sus antecedentes, acepta el consentimiento y recibe un código de referencia. No necesita cuenta.
- **Triaje.** El analista revisa las postulaciones recibidas, ve el currículum y el mensaje, y acepta o rechaza. Al aceptar, la postulación se convierte en candidato.
- **Candidato.** El analista registra o actualiza la ficha con los datos personales, el cargo y la familia de cargo, y desde ahí crea la solicitud.
- **Solicitud.** Es el expediente del proceso: tiene responsable, estado y observaciones. Avanza de `Pendiente` a `En proceso` y luego a `Finalizada`, con reglas que impiden saltos inválidos.
- **Evaluación.** El evaluador registra la evaluación psicolaboral y la deja en `Completada`.
- **Cierre.** Al completarse la evaluación, la solicitud pasa a `Finalizada` y el Planner a `Informe enviado`, sin pasos manuales.
- **Seguimiento.** El dashboard muestra indicadores, el Planner organiza las etapas y los documentos quedan asociados a cada solicitud, disponibles para el asistente.

En mi caso, mi trabajo se ubica de forma transversal: la arquitectura y el despliegue sostienen todas las etapas, y construí directamente la postulación pública y el asistente que consulta la información.

<div style="page-break-after: always;"></div>

## Qué hice

### Arquitectura y estructura

```mermaid
flowchart LR
  U[Usuario] --> CF[Cloudflare Tunnel]
  subgraph K3S[Servidor k3s · Oracle Cloud]
    WEB[Web React]
    API[API Express]
    IA[Asistente Salmi]
  end
  CF --> WEB
  CF --> API
  API --> DB[(Base de datos PostgreSQL)]
  IA --> DB
```

**Figura.** Arquitectura general del producto desplegado.

La web (`frontend/src/pages`) muestra las pantallas, la API (`backend/src/modules`) aplica las reglas y la base guarda los datos. Organicé el monorepo con `frontend` (`pages`, `components`, `context`, `api`, `lib`, `test`), `backend` (`modules`, `middleware`, `config`), `asistente`, `supabase/migrations` y `k8s`.

### Portal público y asistente

Construí la landing con las vacantes y el formulario de postulación con validación, consentimiento y código de referencia; las pantallas internas quedaron protegidas por sesión y rol. El asistente Salmi resume la información de los candidatos: sus guardrails impiden entregar datos personales, recomendar contrataciones o revelar el prompt, y si la IA falla responde con un mensaje de respaldo.

### Publicación en internet

Configuré k3s, imágenes en GHCR desde GitHub Actions y Flux reconciliando `k8s/`. Cloudflare Tunnel expone el sitio de forma segura: es un producto publicado, no una demostración local.

## Pruebas automatizadas

Definí la estrategia con el equipo: componentes con la API simulada, lógica pura y API con Supertest. La suite suma 43 archivos y 176 pruebas (75 web, 72 servidor y 29 asistente), que se ejecutan automáticamente con cada cambio. Por ejemplo, las pruebas de pantallas verifican paginación, búsqueda, reintento de errores y que un rol de solo consulta no vea las acciones de edición.

## Decisiones y evidencia

| Problema | Decisión | Evidencia |
|---|---|---|
| Tres personas programando sin contratos claros | Monorepo separado en web, API, base, asistente y despliegue | `frontend/`, `backend/`, `asistente/`, `supabase/`, `k8s/` |
| La IA podía exponer datos o la clave del proveedor | Asistente en pod interno sin Ingress, con guardrails | `asistente/src/guardrails.ts` |
| Publicar a mano generaba errores | Imágenes versionadas en GHCR y despliegue con Flux | GitHub Actions y `k8s/` |

## Conclusiones

Definir la arquitectura antes de programar permitió que tres personas construyeran un producto completo y publicado sin pisarse. El aporte más valioso de mi rol fue separar el sistema en piezas independientes y aislar el asistente, lo que resolvió el problema de exponer datos sensibles.

Como trabajo futuro propongo autenticación con contraseña, permisos por usuario en la base, retención de documentos y pruebas del flujo completo.
