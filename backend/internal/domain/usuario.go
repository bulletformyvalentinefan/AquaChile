package domain

import (
	"context"
	"errors"
)

// ErrUsuarioNoEncontrado indica que no existe perfil interno para la identidad
// autenticada (la cuenta existe en Auth pero no fue provisionada).
var ErrUsuarioNoEncontrado = errors.New("usuario no encontrado")

// Usuario es el perfil interno resuelto desde la tabla usuarios. El rol vive
// aquí, no en el token.
type Usuario struct {
	ID     ID
	Email  string
	Nombre string
	Rol    Rol
	Activo bool
}

// UsuarioRepositorio resuelve el perfil interno por identidad.
type UsuarioRepositorio interface {
	PorID(ctx context.Context, id ID) (Usuario, error)
}
