<p align="center">
  <img src="../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="140">
</p>

<h1 align="center">Documentación · AquaChile</h1>

<p align="center">
  Documentación vigente del producto: estado, arquitectura, asistente, Microsoft 365 y operación.
</p>

> **Fase actual:** producto en operación controlada · M365 + agente + agenda · validación de carga 2026-11-27.  
> El código manda. Lo que no esté en este índice está en [archivo/](archivo/README.md) o en el historial de Git.

---

## Empezar aquí

| Documento | Para qué |
|---|---|
| [ESTADO.md](ESTADO.md) | Fase actual, qué está implementado y qué falta |
| [IMPLEMENTADO.md](IMPLEMENTADO.md) | Evidencia de lo construido y dónde vive |
| [CONTRIBUCIONES.md](CONTRIBUCIONES.md) | Rol y responsabilidad principal de cada integrante |

## Arquitectura y operación

| Documento | Para qué |
|---|---|
| [arquitectura/ARQUITECTURA.md](arquitectura/ARQUITECTURA.md) | Capas, stack, modelo de datos, seguridad y límites |
| [arquitectura/DOCUMENTOS_Y_SHAREPOINT.md](arquitectura/DOCUMENTOS_Y_SHAREPOINT.md) | CV, entrevista, informe y carpetas en SharePoint |
| [despliegue/K3S.md](despliegue/K3S.md) | k3s, Zot, Jenkins, Cloudflare Tunnel, Flux y operación |
| [INCORPORACION_SSO.md](INCORPORACION_SSO.md) | Diseño para activar Entra ID cuando el producto pase a uso real |
| [entregas/COBERTURA.md](entregas/COBERTURA.md) | Suite de seguridad, cobertura de módulos críticos y CI |

## Asistente Salmi

| Documento | Para qué |
|---|---|
| [asistente/ARQUITECTURA.md](asistente/ARQUITECTURA.md) | Pod, endpoints, agente, herramientas y confirmación |
| [asistente/ROLES_Y_FRASES.md](asistente/ROLES_Y_FRASES.md) | Matriz de roles, frases frecuentes y auditoría |
| [asistente/UI.md](asistente/UI.md) | Componentes, estados, botones y presentación de datos |
| [asistente/POLITICA_DATOS.md](asistente/POLITICA_DATOS.md) | PII, prompt injection y límites de la IA |
| [asistente/MODELOS.md](asistente/MODELOS.md) | OpenCode Go, DeepSeek y fallback |

## Microsoft 365

| Documento | Para qué |
|---|---|
| [producto-m365/PRODUCTO_M365.md](producto-m365/PRODUCTO_M365.md) | Arquitectura Graph, Planner, SharePoint, Teams y estado implementado |
| [producto-m365/MOTOR_INFORME_IA.md](producto-m365/MOTOR_INFORME_IA.md) | Pipeline VTT → JSON → Excel y límites de la IA |
| [producto-m365/M365_REFERENCIA_TECNICA.md](producto-m365/M365_REFERENCIA_TECNICA.md) | Restricciones y permisos de Graph |

## Referencias de código

- [backend/README.md](../backend/README.md) · API, módulos y endpoints.
- [frontend/README.md](../frontend/README.md) · estructura, rutas y componentes.
- [supabase/README.md](../supabase/README.md) · migraciones, seed y datos.
- [k8s/asistente/README.md](../k8s/asistente/README.md) · manifiestos y secretos de Salmi.
- [clusters/k3s/README.md](../clusters/k3s/README.md) · bootstrap de Flux.
- [backend/certs/README.md](../backend/certs/README.md) · TLS de Supabase.

## Histórico

- [archivo/README.md](archivo/README.md) · documentos retirados y cómo recuperarlos desde Git.

## Mantenimiento

1. Un tema, un documento. Si ya existe, se enlaza; no se duplica.
2. Todo documento nuevo se agrega a este índice.
3. Si una feature cambia, se actualiza [IMPLEMENTADO.md](IMPLEMENTADO.md) y el documento de su área.
4. Si un documento deja de servir, se mueve a `docs/archivo/` o se elimina; el historial de Git conserva la versión anterior.
5. No se incluyen credenciales, tokens, correos reales ni datos personales.
6. Antes de cerrar un cambio: `bun docs:check`.
