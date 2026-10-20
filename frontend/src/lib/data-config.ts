export function resolveDataConfig(env: Record<string, unknown>) {
  if (env.VITE_DATA_MODE === 'fixtures') return { mode: 'fixtures' as const, url: '', error: null };
  const url = typeof env.VITE_API_URL === 'string' ? env.VITE_API_URL.replace(/\/+$/, '') : '';
  const mode = env.VITE_DATA_MODE;
  let error: string | null = null;
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || url.includes('<')) throw new Error();
  } catch {
    error = 'Configura VITE_API_URL para usar la API.';
  }
  if (mode !== undefined && mode !== '' && mode !== 'api') error = 'VITE_DATA_MODE debe ser api o fixtures.';
  return { mode: 'api' as const, url, error };
}
