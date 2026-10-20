// Simulated integration only: no Supabase service or database persistence.
// Every identity, token and business record in this server is synthetic.
import { createServer } from 'node:http';

const user = { id: '00000000-0000-4000-8000-000000000022', aud: 'authenticated', role: 'authenticated', email: 'e2e@example.invalid', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
const profile = { id: user.id, email: user.email, nombre: 'Usuario E2E sintetico', rol: 'jefatura', permisos: ['solicitud:ver_todas', 'metricas:ver'] };
const solicitud = {
  id: '00000000-0000-4000-8000-000000000023', nombre: 'Candidato E2E sintetico',
  reclutador: 'Reclutador sintetico', origen: 'EXTERNO', familia: 'OPERATIVO', cargo: 'Cargo sintetico',
  estado: 'Evaluacion_Recibida', fecha_solicitud: '2026-01-01', categoria: '',
};

createServer(async (req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1:4318').pathname;
  res.setHeader('Access-Control-Allow-Origin', 'http://localhost:4317');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Content-Type', 'application/json');
  if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
  let data;
  if (path === '/health') data = { synthetic: true };
  else if (path === '/auth/v1/token' && req.method === 'POST') {
    for await (const _chunk of req) { /* Drain the synthetic login body. */ }
    const payload = Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    data = { access_token: `synthetic.${payload}.not-a-signature`, refresh_token: 'synthetic-refresh', token_type: 'bearer', expires_in: 3600, user };
  } else if (path === '/auth/v1/logout' && req.method === 'POST') { res.writeHead(204).end(); return; }
  else if (path === '/auth/v1/user') data = user;
  else if (!req.headers.authorization?.startsWith('Bearer synthetic.')) {
    res.writeHead(401).end(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Synthetic session required' } })); return;
  } else if (path === '/api/me') data = profile;
  else if (path === '/api/solicitudes') data = { data: [solicitud], meta: { page: 1, perPage: 100, total: 1, pages: 1 } };
  else if (path === '/api/postulaciones') data = { data: [], meta: { page: 1, perPage: 100, total: 0, pages: 0 } };
  else if (path === '/api/metricas') data = { data: { total: 37, por_categoria: [], por_familia_origen: [], por_reclutador: [], por_mes: [], timing_promedio_dias: null } };
  else { res.writeHead(501).end(JSON.stringify({ error: { code: 'UNMOCKED', message: 'No synthetic fixture for this endpoint' } })); return; }
  res.end(JSON.stringify(data));
}).listen(4318, '127.0.0.1');
