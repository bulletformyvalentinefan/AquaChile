package domain

import "context"

// PostulacionRepositorio persiste las postulaciones del formulario público.
type PostulacionRepositorio interface {
	// Crear guarda la postulación. Si la clave de idempotencia ya existe,
	// devuelve la existente sin crear un duplicado.
	Crear(ctx context.Context, postulacion PostulacionPublica) (PostulacionPublica, error)
	// PorIdempotencyKey busca por clave; el segundo valor indica si existe.
	PorIdempotencyKey(ctx context.Context, clave string) (PostulacionPublica, bool)
}
