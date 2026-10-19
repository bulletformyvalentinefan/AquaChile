package api

import (
	"errors"
	"net/http"
	"strings"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/auth"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Autenticacion valida el Bearer token, resuelve el perfil interno desde el
// repositorio y lo deja en el contexto. El rol sale de la base, no del token.
func Autenticacion(verificador auth.Verificador, usuarios domain.UsuarioRepositorio) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if verificador == nil || usuarios == nil {
				writeJSON(w, http.StatusServiceUnavailable, errorBody("AUTH_NO_CONFIGURADA", "Autenticación no configurada."))
				return
			}

			token, ok := bearer(r)
			if !ok {
				writeJSON(w, http.StatusUnauthorized, errorBody("NO_AUTENTICADO", "Falta el token Bearer."))
				return
			}

			identidad, err := verificador.Verificar(r.Context(), token)
			if err != nil {
				writeJSON(w, http.StatusUnauthorized, errorBody("TOKEN_INVALIDO", "El token no es válido."))
				return
			}

			usuario, err := usuarios.PorID(r.Context(), identidad.UsuarioID)
			switch {
			case errors.Is(err, domain.ErrUsuarioNoEncontrado):
				writeJSON(w, http.StatusForbidden, errorBody("SIN_PERFIL", "No existe perfil interno para el usuario."))
				return
			case err != nil:
				writeJSON(w, http.StatusInternalServerError, errorBody("ERROR_INTERNO", "No se pudo resolver el perfil."))
				return
			}

			if !usuario.Activo {
				writeJSON(w, http.StatusForbidden, errorBody("USUARIO_INACTIVO", "El usuario está inactivo."))
				return
			}

			next.ServeHTTP(w, r.WithContext(auth.ConUsuario(r.Context(), usuario)))
		})
	}
}

// bearer extrae el token de un encabezado Authorization: Bearer <token>.
func bearer(r *http.Request) (string, bool) {
	cabecera := strings.TrimSpace(r.Header.Get("Authorization"))
	if cabecera == "" {
		return "", false
	}
	partes := strings.SplitN(cabecera, " ", 2)
	if len(partes) != 2 || !strings.EqualFold(partes[0], "Bearer") {
		return "", false
	}
	token := strings.TrimSpace(partes[1])
	if token == "" {
		return "", false
	}
	return token, true
}
