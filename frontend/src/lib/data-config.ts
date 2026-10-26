// La aplicación publicada es una demo sin sesión ni servicios externos.
// Se ignoran variables antiguas para que un despliegue no reactive el login.
export function resolveDataConfig(_env: Record<string, unknown>) {
  return { mode: 'fixtures' as const, url: '', error: null };
}
