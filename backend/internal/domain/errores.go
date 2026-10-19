package domain

import "errors"

// Errores de negocio que los repositorios y reglas devuelven y que el API
// traduce a códigos HTTP. Se comparan con errors.Is.
var (
	// ErrNoEncontrado: el recurso no existe o fue borrado lógicamente.
	ErrNoEncontrado = errors.New("recurso no encontrado")
	// ErrConflicto: la versión enviada ya no es la vigente (edición
	// concurrente) o el recurso cambió de estado entre lectura y escritura.
	ErrConflicto = errors.New("el recurso cambió; recarga e intenta de nuevo")
	// ErrNoAutorizado: el usuario no tiene permiso sobre ese recurso concreto.
	ErrNoAutorizado = errors.New("no autorizado")
	// ErrTransicionInvalida: el estado destino no es alcanzable desde el actual.
	ErrTransicionInvalida = errors.New("transición no permitida")
	// ErrEstadoInvalido: la operación no aplica al estado actual del recurso.
	ErrEstadoInvalido = errors.New("operación no permitida en el estado actual")
)
