// Compara texto sin distinguir mayúsculas ni tildes (ej: "perez" encuentra "Pérez").
export function normalizarBusqueda(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
