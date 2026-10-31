# Certificado TLS de Supabase

`supabase-ca-2021.crt` es la raíz **Supabase Root 2021 CA** que usa el pooler
de Supabase. Se incluye en la imagen para que `pg` valide el certificado TLS en
producción (`rejectUnauthorized: true`), en vez de desactivar la verificación.

## Cómo se obtuvo

```bash
openssl s_client -starttls postgres \
  -connect aws-0-sa-east-1.pooler.supabase.com:5432 \
  -servername aws-0-sa-east-1.pooler.supabase.com \
  -showcerts </dev/null
```

Se guardó el certificado raíz de la cadena (el último `BEGIN CERTIFICATE`).

## Cuándo actualizarlo

Si Supabase cambia la CA o el pooler presenta un error de validación TLS,
descarga la cadena nueva y reemplaza este archivo. No desactives la validación
en producción: si el archivo falta, la API falla a propósito.
