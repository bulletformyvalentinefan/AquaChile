// Dominios que solo existen en pruebas. En producción no se encola nada
// hacia ellos: generan rebotes y Brevo puede suspender la cuenta.
const DOMINIOS_DE_PRUEBA = [
  '.test',
  '.invalid',
  '.example',
  '.localhost',
  'demo.cl',
  'postulante.test',
  'correo.test',
];

export function esDominioDePrueba(correo: string): boolean {
  const dominio = correo.trim().toLowerCase().split('@').pop() ?? '';
  return DOMINIOS_DE_PRUEBA.some((sufijo) => dominio === sufijo.replace(/^\./, '') || dominio.endsWith(sufijo));
}
