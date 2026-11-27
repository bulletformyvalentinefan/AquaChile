// Servicio de avisos internos: campanita y correo según las preferencias del
// usuario. Un fallo de correo no impide guardar el aviso en la campanita.
import type { Rol } from '../../catalogos.js';
import type { ServicioNotificaciones } from '../notificaciones/notificaciones.service.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import type { RepoUsuarios } from '../usuarios/usuarios.repository.js';
import type { PreferenciasAviso } from './avisos.model.js';
import type { RepoAvisos } from './avisos.repository.js';

interface Deps {
  repo: RepoAvisos;
  usuarios: RepoUsuarios;
  notificaciones?: ServicioNotificaciones;
  appUrl?: string;
}

type NuevoAvisoInterno = {
  tipo: string;
  titulo: string;
  cuerpo?: string;
  enlace?: string | null;
  clave?: string | null;
};

export function crearServicioAvisos({ repo, usuarios, notificaciones, appUrl = '' }: Deps) {
  async function crearParaUsuario(usuarioId: string, aviso: NuevoAvisoInterno) {
    // El aviso es secundario: si falla, la operación de negocio ya se guardó.
    try {
      const [usuario, preferencias] = await Promise.all([
        usuarios.obtener(usuarioId),
        repo.preferencias(usuarioId),
      ]);
      if (!usuario) return;

      if (preferencias.campanita) {
        await repo.crear({ ...aviso, usuarioId });
      }
      if (!preferencias.correo) return;

      const destino = preferencias.correoDestino ?? usuario.correo;
      if (!destino) return;
      const enlace = aviso.enlace
        ? `${appUrl.replace(/\/+$/, '')}${aviso.enlace.startsWith('/') ? '' : '/'}${aviso.enlace}`
        : '';
      await notificaciones?.encolar({
        plantilla: 'aviso_interno',
        destinatario: destino,
        datos: {
          asunto: aviso.titulo,
          mensaje: [aviso.cuerpo, enlace].filter(Boolean).join('\n\n'),
        },
        ...(aviso.clave ? { metadata: { clave: aviso.clave } } : {}),
      });
    } catch (error) {
      console.warn('No se pudo crear el aviso:', error instanceof Error ? error.message : error);
    }
  }

  async function crearParaRol(rol: Rol, aviso: NuevoAvisoInterno) {
    try {
      for (const usuario of await usuarios.listar(rol)) {
        await crearParaUsuario(usuario.id, aviso);
      }
    } catch (error) {
      console.warn('No se pudieron crear los avisos del rol:', error instanceof Error ? error.message : error);
    }
  }

  return {
    crearParaUsuario,
    crearParaRol,
    listar: (usuarioId: string, limite?: number) => repo.listar(usuarioId, limite),
    resumen: (usuarioId: string) => repo.resumen(usuarioId),
    marcarLeida: (id: string, usuarioId: string) => repo.marcarLeida(id, usuarioId),
    leerTodas: (usuarioId: string) => repo.marcarTodas(usuarioId),
    preferencias: (usuarioId: string) => repo.preferencias(usuarioId),
    guardarPreferencias(usuarioId: string, datos: PreferenciasAviso) {
      return repo.guardarPreferencias(usuarioId, {
        campanita: datos.campanita,
        correo: datos.correo,
        correoDestino: datos.correoDestino?.trim().toLowerCase() || null,
      });
    },
    usuario: (usuarioId: string): Promise<Usuario | null> => usuarios.obtener(usuarioId),
  };
}

export type ServicioAvisos = ReturnType<typeof crearServicioAvisos>;
