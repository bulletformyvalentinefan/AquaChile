package auth

import (
	"context"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

type usuarioKey struct{}

// ConUsuario adjunta el perfil interno resuelto al contexto de la petición.
func ConUsuario(ctx context.Context, usuario domain.Usuario) context.Context {
	return context.WithValue(ctx, usuarioKey{}, usuario)
}

// UsuarioDesde recupera el perfil interno del contexto de la petición.
func UsuarioDesde(ctx context.Context) (domain.Usuario, bool) {
	usuario, ok := ctx.Value(usuarioKey{}).(domain.Usuario)
	return usuario, ok
}
