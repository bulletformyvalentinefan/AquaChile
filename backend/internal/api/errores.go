package api

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/auth"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// responderError traduce los errores de dominio al contrato HTTP. Lo que no
// es un error de negocio se registra y se responde como 500 genérico, sin
// filtrar detalles internos al cliente.
func (h *handler) responderError(w http.ResponseWriter, r *http.Request, err error, mensajeInterno string) {
	var validacion domain.ErroresDeValidacion
	switch {
	case errors.As(err, &validacion):
		writeJSON(w, http.StatusUnprocessableEntity, validacionResponse{
			Error:  errorDetail{Code: "VALIDACION", Message: validacion.Error()},
			Campos: validacion,
		})
	case errors.Is(err, domain.ErrNoEncontrado):
		writeJSON(w, http.StatusNotFound, errorBody("NO_ENCONTRADO", "El recurso no existe o fue eliminado."))
	case errors.Is(err, domain.ErrConflicto):
		writeJSON(w, http.StatusConflict, errorBody("CONFLICTO", "Otra persona modificó este registro. Recarga e intenta de nuevo."))
	case errors.Is(err, domain.ErrNoAutorizado):
		writeJSON(w, http.StatusForbidden, errorBody("SIN_PERMISOS", "No tienes permiso para esta acción."))
	case errors.Is(err, domain.ErrTransicionInvalida):
		writeJSON(w, http.StatusConflict, errorBody("TRANSICION_INVALIDA", "Ese cambio de estado no está permitido."))
	case errors.Is(err, domain.ErrEstadoInvalido):
		writeJSON(w, http.StatusConflict, errorBody("ESTADO_INVALIDO", "La operación no aplica al estado actual."))
	default:
		h.logger.Error(mensajeInterno, "error", err, "request_id", RequestIDFromContext(r.Context()))
		writeJSON(w, http.StatusInternalServerError, errorBody("ERROR_PERSISTENCIA", mensajeInterno))
	}
}

// usuarioConPermiso exige sesión y, si se indica, el permiso. Responde y
// devuelve false cuando no se cumple.
func usuarioConPermiso(w http.ResponseWriter, r *http.Request, permisos ...domain.Permiso) (domain.Usuario, bool) {
	usuario, ok := auth.UsuarioDesde(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, errorBody("NO_AUTENTICADO", "Sesión no disponible."))
		return domain.Usuario{}, false
	}
	if len(permisos) == 0 {
		return usuario, true
	}
	for _, permiso := range permisos {
		if domain.Puede(usuario.Rol, permiso) {
			return usuario, true
		}
	}
	writeJSON(w, http.StatusForbidden, errorBody("SIN_PERMISOS", "No tienes permiso para esta acción."))
	return domain.Usuario{}, false
}

// idDeRuta lee y valida el UUID del segmento {nombre} de la ruta.
func idDeRuta(w http.ResponseWriter, r *http.Request, nombre string) (domain.ID, bool) {
	id, err := domain.ParseID(r.PathValue(nombre))
	if err != nil {
		writeJSON(w, http.StatusBadRequest, errorBody("ID_INVALIDO", "El identificador debe ser un UUID."))
		return domain.ID{}, false
	}
	return id, true
}

// leerJSON decodifica un cuerpo JSON acotado y rechaza campos desconocidos.
func leerJSON(w http.ResponseWriter, r *http.Request, destino any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(destino); err != nil {
		writeJSON(w, http.StatusBadRequest, errorBody("SOLICITUD_INVALIDA", "El cuerpo JSON no es válido."))
		return false
	}
	return true
}

// noConfigurado responde 503 cuando falta una dependencia del recurso.
func noConfigurado(w http.ResponseWriter, recurso string) {
	writeJSON(w, http.StatusServiceUnavailable, errorBody("NO_CONFIGURADO", recurso+" no está disponible."))
}
