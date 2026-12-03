# Incorporación de SSO con Entra ID

> **Estado:** Pendiente de implementación. Se activa cuando el producto pase a uso real.
> **Alcance:** diseño de incorporación. Hoy el acceso es correo + contraseña (scrypt) con token firmado de 12 h.

## Cuándo usarlo

Activar SSO cuando la organización entregue el tenant de Microsoft 365 definitivo y exija que las personas entren con su cuenta corporativa. Mientras el producto siga con datos sintéticos, el login actual es suficiente.

## Requisitos previos

1. Tenant de Entra ID y dominio corporativo verificados.
2. Registro de aplicación (Web) con:
   - Redirect URI: `https://aquachile.plop.blog/api/auth/entra/callback`.
   - Scopes delegados: `openid`, `profile`, `email`.
   - Client secret guardado en Kubernetes, nunca en el repositorio.
3. Definir si el acceso se limita por grupo de seguridad o por dominio de correo.
4. Aprobar el mapeo de roles: los roles siguen en `usuarios.rol`; Entra ID solo autentica.

## Flujo propuesto

1. El frontend muestra “Entrar con Microsoft” y redirige a `/api/auth/entra/inicio`.
2. El backend genera `state` + PKCE, guarda el desafío en una cookie `HttpOnly` de corta vida y redirige a Entra ID.
3. Entra ID devuelve el código al callback.
4. El backend valida `state`, canjea el código y verifica el `id_token` contra JWKS (firma, `iss`, `aud`, `exp` y tenant).
5. Busca `usuarios.correo` por el correo/UPN verificado.
   - Si el usuario existe y está activo, emite el token de sesión actual.
   - Si no existe, responde 403; no crea usuarios automáticamente.
6. El frontend guarda el token igual que hoy y sigue usando la matriz de permisos existente.

## Cambios de código

- `backend/src/config.ts`: `ENTRA_TENANT_ID`, `ENTRA_CLIENT_ID`, `ENTRA_CLIENT_SECRET`, `ENTRA_REDIRECT_URI`.
- `backend/src/modules/auth/`: rutas `entra/inicio` y `entra/callback`, cliente OIDC y verificación JWKS.
- `frontend/src/pages/LoginPage.tsx`: botón de Microsoft y manejo del retorno.
- `supabase/migrations/`: si se requiere, `entra_oid` y `ultimo_acceso_sso` en `usuarios`.
- Documentación de operación: rotación del secret y revocación de acceso.

## Seguridad y pruebas

- Rechazar token vencido, firma inválida, audiencia/tenant incorrectos y `state` distinto.
- Rechazar correo no registrado o usuario inactivo sin revelar si existe.
- No crear usuarios ni elevar roles desde claims de Entra.
- Probar que el token de sesión emitido conserva el rol de `usuarios.rol`.
- No registrar tokens, códigos ni secretos en logs.

## Activación y reversa

1. Configurar el registro de app y los secretos en el clúster.
2. Desplegar con la bandera `ENTRA_SSO_HABILITADO=false`.
3. Probar en un entorno de staging con usuarios de prueba.
4. Activar la bandera y mantener el login por contraseña como respaldo durante una semana.
5. Revertir la bandera si falla; el login actual no se elimina en esta fase.

## Criterios de aceptación

- Una persona con cuenta corporativa entra sin contraseña local.
- Un correo no registrado recibe 403.
- Los roles y permisos no cambian respecto del login actual.
- El secret se rota sin redeploy de la aplicación.
- La documentación de operación queda en `docs/despliegue/`.
