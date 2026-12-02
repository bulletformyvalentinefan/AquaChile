import { describe, expect, it, vi } from 'vitest';

const pedir = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock('./cliente', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./cliente')>()),
  pedir,
}));

import { apiAvisos } from './avisos';
import { apiAsistente } from './asistente';
import { apiAuth } from './auth';
import { apiCandidatos } from './candidatos';
import { apiDashboard } from './dashboard';
import { apiDocumentos } from './documentos';
import { apiEstadisticas } from './estadisticas';
import { apiEvaluaciones } from './evaluaciones';
import { apiExpediente } from './expediente';
import { apiM365 } from './m365';
import { apiNotificaciones } from './notificaciones';
import { apiPortal } from './portal';
import { apiPostulaciones } from './postulaciones';
import { apiEmpleos, apiS1 } from './s1';
import { apiSolicitudes } from './solicitudes';

const NUEVO = {
  nombre: 'Pedro Ficticio', correo: 'p@test.cl', telefono: '+56911111111', cargo: 'Operador',
  familia: 'Operativo', requisicionId: null, fuente: 'portal', campana: '', respuestasFiltro: {},
  mensaje: 'Hola', consentimiento: true,
} as never;

const SOLICITUD = {
  candidatoId: 'c1', cargo: 'Operador', familia: 'Operativo', fechaSolicitud: '', responsableId: '',
  observaciones: '',
} as never;

describe('módulos de API', () => {
  it('arma las llamadas de candidatos, solicitudes y evaluaciones', async () => {
    await apiAuth.login('a@demo.cl', 'demo1234');
    await apiCandidatos.listar('pedro', { limit: 5 });
    await apiCandidatos.obtener('c1');
    await apiCandidatos.crear(NUEVO);
    await apiCandidatos.actualizar('c1', NUEVO);

    await apiSolicitudes.listar({ estado: 'Pendiente' });
    await apiSolicitudes.carga();
    await apiSolicitudes.asignarMasivo(['s1'], { rotacion: true });
    await apiSolicitudes.obtener('s1');
    await apiSolicitudes.eventos('s1');
    await apiSolicitudes.crear(SOLICITUD);
    await apiSolicitudes.actualizar('s1', { observaciones: 'ok' });
    await apiSolicitudes.cambiarEstado('s1', 'En proceso');
    await apiSolicitudes.cerrar('s1', 'Contratado', 'ok');
    await apiSolicitudes.cerrarMasivo(['s1'], 'Rechazado', 'sin cupo');
    await apiSolicitudes.moverPlanner('s1', 'Entrevista Agendada', '2026-12-01');
    await apiSolicitudes.registrarEntrevista('s1', { fecha: '2026-12-01', hora: '10:00', calendario: 'local' });
    await apiSolicitudes.marcarConfirmacion('s1', 'confirmada');
    await apiSolicitudes.contactar('s1', { asunto: 'Hola', mensaje: 'Mensaje' });

    await apiEvaluaciones.listarPorSolicitud('s1');
    await apiEvaluaciones.crear({ solicitudId: 's1', fechaEvaluacion: '2026-12-01', resultado: 'Recomendado', observaciones: '', competencias: [], estado: 'Completada' });
    await apiEvaluaciones.actualizar('e1', { fechaEvaluacion: '2026-12-01', resultado: 'Recomendado', observaciones: '', competencias: [], estado: 'Completada' });

    expect(pedir).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({ method: 'POST' }));
    expect(pedir).toHaveBeenCalledWith('/api/solicitudes/s1/estado', expect.objectContaining({ method: 'PATCH' }));
  });

  it('arma las llamadas de documentos, postulaciones y portal', async () => {
    const archivo = new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' });
    await apiDocumentos.listar('s1');
    await apiDocumentos.subir('s1', 'cv', archivo);
    const abrir = vi.spyOn(window, 'open').mockImplementation(() => null);
    await apiDocumentos.descargar({ id: 'd1', url: 'https://sp.demo/cv.pdf', nombreOriginal: 'cv.pdf' } as never);
    expect(abrir).toHaveBeenCalled();

    await apiPostulaciones.crear({ nombre: 'Pedro', correo: 'p@test.cl', telefono: '+56911111111', cargo: 'Operador', familia: 'Operativo', mensaje: 'Hola', consentimiento: true, cvArchivo: archivo } as never);
    await apiPostulaciones.listar('Pendiente', { keywords: 'react' });
    await apiPostulaciones.aceptar('p1', 'e1');
    await apiPostulaciones.rechazar('p1', 'No cumple');

    await apiPortal.crearAcceso('p1');
    await apiPortal.miPostulacion('token');
    await apiPortal.pedirDerecho('token', 'acceso', 'detalle');
    await apiExpediente.obtener('c1');
  });

  it('arma las llamadas de ofertas, m365 e indicadores', async () => {
    await apiS1.catalogos();
    await apiS1.perfiles.listar('c1');
    await apiS1.perfiles.crear({ cargo: 'Operador', familia: 'Operativo', descripcion: '', competencias: [], tests: [], preguntas: [] });
    await apiS1.perfiles.aprobar('p1');
    await apiS1.requisiciones.listar({ q: 'operador', estado: 'publicada' });
    await apiS1.requisiciones.obtener('r1');
    await apiS1.requisiciones.crear({ titulo: 'Operador', cargo: 'Operador', familia: 'Operativo', headcount: 1, prioridad: 'normal', descripcion: '', ubicacion: '', modalidad: 'presencial', funciones: '', requisitos: '', beneficios: '', sueldoRango: '', filtros: [] });
    await apiS1.requisiciones.actualizar('r1', { titulo: 'Operador', cargo: 'Operador', familia: 'Operativo', headcount: 1, prioridad: 'normal', descripcion: '', ubicacion: '', modalidad: 'presencial', funciones: '', requisitos: '', beneficios: '', sueldoRango: '', filtros: [] });
    await apiS1.requisiciones.accion('r1', 'publicar');
    await apiEmpleos.listar({ q: 'operador', familia: 'Operativo' });
    await apiEmpleos.obtener('r1');

    await apiM365.estado();
    await apiM365.guardar({ nombre: 'Demo', tenantDominio: 'demo.onmicrosoft.com', siteId: 's', driveId: 'd', plannerGroupId: '', plannerPlanId: '', organizerId: '', senderEmail: '' });
    await apiM365.probar();
    await apiM365.tareas();
    await apiM365.tablero();
    await apiM365.archivos('');
    await apiM365.items('2026');
    await apiM365.reuniones('2026-11-01', '2026-11-30');
    await apiM365.sincronizarSolicitud('s1');
    await apiM365.enviarCorreoSolicitud('s1');
    await apiM365.agendar('s1', '2026-12-01', '10:00');
    await apiM365.generarInforme('s1');
    await apiM365.procesarTranscripcion('s1');
    await apiM365.generarInformeIA('s1');

    await apiDashboard.obtener();
    await apiEstadisticas.obtener();
    await apiNotificaciones.listar({ solicitudId: 's1' });
    await apiNotificaciones.reenviar('m1');
  });

  it('arma las llamadas de avisos y asistente', async () => {
    await apiAvisos.listar();
    await apiAvisos.resumen();
    await apiAvisos.marcarLeida('a1');
    await apiAvisos.leerTodas();
    await apiAvisos.preferencias();
    await apiAvisos.guardarPreferencias({ campanita: true, correo: false, correoDestino: null });

    await apiAsistente.interno('hola', [], { tipo: 'general' } as never);
    await apiAsistente.publico('hola', []);
    await apiAsistente.identidad();
    await apiAsistente.conversaciones();
    await apiAsistente.abrirConversacion({ tipo: 'general' });
    await apiAsistente.previsualizarConversacion({});
    await apiAsistente.obtenerConversacion('c1');
    await apiAsistente.enviarMensaje('c1', 'hola');
    await apiAsistente.confirmarAccion('c1', 'a1');
    await apiAsistente.cancelarAccion('c1', 'a1');
    await apiAsistente.cambiarContexto('c1', { tipo: 'general' });
    await apiAsistente.renombrarConversacion('c1', 'Nuevo');
    await apiAsistente.eliminarConversacion('c1');
  });
});

describe('descarga autenticada de documentos', () => {
  it('pide el binario al backend y lo entrega como descarga', async () => {
    const fetchMock = vi.fn(async () => new Response(new Blob(['pdf']), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    URL.createObjectURL = vi.fn(() => 'blob:cv');
    URL.revokeObjectURL = vi.fn();
    await apiDocumentos.descargar({ id: 'd1', url: null, nombreOriginal: 'cv.pdf' } as never);
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/api/documentos/d1/download'), expect.anything());
    await expect(apiDocumentos.descargar({ id: 'd2', url: 'ftp://x/cv', nombreOriginal: 'cv.pdf' } as never)).rejects.toThrow('Enlace de documento inválido');
    vi.unstubAllGlobals();
  });
});
