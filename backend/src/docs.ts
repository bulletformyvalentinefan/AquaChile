// Swagger UI servido desde el propio backend (sin CDN).
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import express, { Router, type NextFunction, type Request, type Response } from 'express';
import { openapi } from './openapi.js';

const require = createRequire(import.meta.url);
const assets = dirname(require.resolve('swagger-ui-dist'));

const html = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>API AquaChile · Swagger</title>
    <link rel="stylesheet" href="/api/docs/assets/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="/api/docs/assets/swagger-ui-bundle.js"></script>
    <script src="/api/docs/init.js"></script>
  </body>
</html>`;

const init = `window.ui = SwaggerUIBundle({
  url: '/api/openapi.json',
  dom_id: '#swagger-ui',
  deepLinking: true,
  displayRequestDuration: true,
  persistAuthorization: true,
  tryItOutEnabled: true,
});`;

export function rutasDocs(): Router {
  const r = Router();
  // Helmet bloquea scripts inline; Swagger UI se sirve solo en /api/docs.
  const csp = (_req: Request, res: Response, next: NextFunction) => {
    res.set(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self';",
    );
    next();
  };
  r.get('/openapi.json', (_req, res) => {
    res.json(openapi);
  });
  r.get('/docs', csp, (_req, res) => {
    res.type('html').send(html);
  });
  r.get('/docs/init.js', csp, (_req, res) => {
    res.type('application/javascript').send(init);
  });
  r.use('/docs/assets', csp, express.static(assets, { index: false, maxAge: '1d' }));
  return r;
}
