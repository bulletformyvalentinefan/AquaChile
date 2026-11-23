// Envoltorio HTML de los correos transaccionales. El texto plano sigue siendo
// la fuente de verdad; esto solo lo presenta con la marca de AquaChile.
function escapar(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function htmlConLayout(texto: string): string {
  const parrafos = texto
    .split(/\n{2,}/)
    .map((bloque) => `<p style="margin:0 0 12px">${bloque.split('\n').map(escapar).join('<br>')}</p>`)
    .join('');
  return [
    '<!doctype html><html lang="es"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1"></head>',
    '<body style="margin:0;padding:24px;background:#f5f7f9;font-family:Arial,Helvetica,sans-serif;color:#1f2933">',
    '<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:8px;padding:24px">',
    '<h2 style="margin:0 0 16px;font-size:18px;color:#0b5f8a">AquaChile · Reclutamiento</h2>',
    parrafos,
    '<hr style="border:none;border-top:1px solid #e4e7eb;margin:24px 0 12px">',
    '<p style="margin:0;font-size:12px;color:#616e7c">Recibiste este correo por un proceso de selección de AquaChile. ',
    'Tratamos tus datos según la Ley 21.719; responde a este correo para ejercer tus derechos.</p>',
    '</div></body></html>',
  ].join('');
}
