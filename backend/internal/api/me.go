package api

import (
	"net/http"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/auth"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// usuarioResponse es el contrato de GET /api/me.
type usuarioResponse struct {
	ID       string   `json:"id"`
	Email    string   `json:"email"`
	Nombre   string   `json:"nombre"`
	Rol      string   `json:"rol"`
	Permisos []string `json:"permisos"`
}

// me devuelve el perfil y los permisos efectivos de la sesión.
func (h *handler) me(w http.ResponseWriter, r *http.Request) {
	usuario, ok := auth.UsuarioDesde(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, errorBody("NO_AUTENTICADO", "Sesión no disponible."))
		return
	}

	permisos := domain.PermisosDe(usuario.Rol)
	lista := make([]string, 0, len(permisos))
	for _, permiso := range permisos {
		lista = append(lista, string(permiso))
	}

	writeJSON(w, http.StatusOK, usuarioResponse{
		ID:       usuario.ID.String(),
		Email:    usuario.Email,
		Nombre:   usuario.Nombre,
		Rol:      usuario.Rol.String(),
		Permisos: lista,
	})
}
