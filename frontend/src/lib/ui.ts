// Presentación: iniciales, color de avatar, escape. Sin dependencias DOM.

export function iniciales(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(' ')
    .filter(Boolean)
    .map((x) => x[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();
}

const PALETA = ['#211F1D', '#3A3835', '#6E6B65', '#8A8781', '#383633'];

export function avatarColor(name: string): string {
  let h = 0;
  for (const ch of name) h += ch.charCodeAt(0);
  return PALETA[h % PALETA.length];
}

export function hoyCL(): string {
  return new Date().toLocaleDateString('es-CL');
}
