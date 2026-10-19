package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Usuarios resuelve el perfil interno desde la tabla usuarios. El rol se lee
// siempre de la base, nunca del token (REQ-SEC-02).
type Usuarios struct {
	pool *Pool
}

// NuevosUsuarios crea el repositorio sobre un pool existente.
func NuevosUsuarios(pool *Pool) *Usuarios {
	return &Usuarios{pool: pool}
}

// PorID devuelve el perfil interno del usuario o domain.ErrUsuarioNoEncontrado.
func (u *Usuarios) PorID(ctx context.Context, id domain.ID) (domain.Usuario, error) {
	if id.IsNil() {
		return domain.Usuario{}, domain.ErrUsuarioNoEncontrado
	}

	const consulta = `
		select id, email, nombre, rol::text, activo
		from public.usuarios
		where id = $1`

	var usuario domain.Usuario
	var rol string
	err := u.pool.pool.QueryRow(ctx, consulta, id).Scan(
		&usuario.ID, &usuario.Email, &usuario.Nombre, &rol, &usuario.Activo,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Usuario{}, domain.ErrUsuarioNoEncontrado
	}
	if err != nil {
		return domain.Usuario{}, fmt.Errorf("no se pudo leer el usuario: %w", err)
	}

	rolNormalizado, err := domain.ParseRol(rol)
	if err != nil {
		return domain.Usuario{}, fmt.Errorf("el usuario %s tiene un rol inválido: %w", id, err)
	}
	usuario.Rol = rolNormalizado
	return usuario, nil
}
