// Verificación server-side de Cloudflare Turnstile. Sin secret configurado
// se omite (desarrollo y tests); en producción el secret es obligatorio.
export async function verificarTurnstile(
  token: string | undefined,
  secret: string,
  fetchFn: typeof fetch = fetch,
): Promise<boolean> {
  if (!secret) return true;
  if (!token?.trim()) return false;
  try {
    const respuesta = await fetchFn('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token.trim() }),
      signal: AbortSignal.timeout(5000),
    });
    if (!respuesta.ok) return false;
    const datos = (await respuesta.json()) as { success?: boolean };
    return datos.success === true;
  } catch {
    return false;
  }
}
