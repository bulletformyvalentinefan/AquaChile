// Identificadores de negocio. Todo ID es un UUID y se trata siempre como
// string: no se convierte a número ni se hashea (REQ-UUID-03/04).

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Genera un UUID v4 con el generador criptográfico del navegador.
// Requiere contexto seguro (HTTPS o localhost), igual que Supabase Auth.
export function nuevoId(): string {
  return globalThis.crypto.randomUUID();
}

// UUID determinista solo para fixtures de demo. No se usa para IDs de negocio.
export function idDemo(secuencia: number): string {
  const tail = Math.max(0, Math.trunc(secuencia)).toString(16).padStart(12, '0').slice(-12);
  return `00000000-0000-4000-8000-${tail}`;
}

// Valida que un string sea un UUID v4 canónico.
export function esUuid(value: string): boolean {
  return UUID_V4_RE.test(value);
}
