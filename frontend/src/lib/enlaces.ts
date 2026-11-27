// Solo enlaces https: evita que un valor guardado se convierta en javascript:.
export function enlaceHttps(url: string | null | undefined): string | undefined {
  try {
    const enlace = new URL(url ?? '');
    return enlace.protocol === 'https:' ? enlace.href : undefined;
  } catch {
    return undefined;
  }
}
