package api

import (
	"net/http"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/auth"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// catalogosResponse es el contrato de GET /api/catalogos (REQ-API-33).
type catalogosResponse struct {
	Familias     []string                `json:"familias"`
	Estados      []domain.EstadoCatalogo `json:"estados"`
	Reclutadores []string                `json:"reclutadores"`
	Ubicaciones  []string                `json:"ubicaciones"`
	Competencias []string                `json:"competencias"`
	Motivos      []string                `json:"motivos"`
	Evaluadores  []domain.Evaluador      `json:"evaluadores"`
}

// catalogos responde GET /api/catalogos con la fuente única de catálogos.
func (h *handler) catalogos(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.UsuarioDesde(r.Context()); !ok {
		writeJSON(w, http.StatusUnauthorized, errorBody("NO_AUTENTICADO", "Sesión no disponible."))
		return
	}
	if h.catalogosRepo == nil {
		writeJSON(w, http.StatusServiceUnavailable, errorBody("NO_CONFIGURADO", "Los catálogos no están disponibles."))
		return
	}

	ctx := r.Context()
	familias, err := h.catalogosRepo.Familias(ctx)
	if err != nil {
		h.logger.Error("no se pudieron leer las familias", "error", err)
		writeJSON(w, http.StatusInternalServerError, errorBody("ERROR_PERSISTENCIA", "No se pudieron obtener los catálogos."))
		return
	}
	estados, err := h.catalogosRepo.EstadosFlujo(ctx)
	if err != nil {
		h.logger.Error("no se pudieron leer los estados", "error", err)
		writeJSON(w, http.StatusInternalServerError, errorBody("ERROR_PERSISTENCIA", "No se pudieron obtener los catálogos."))
		return
	}
	reclutadores, err := h.catalogosRepo.Reclutadores(ctx)
	if err != nil {
		h.logger.Error("no se pudieron leer los reclutadores", "error", err)
		writeJSON(w, http.StatusInternalServerError, errorBody("ERROR_PERSISTENCIA", "No se pudieron obtener los catálogos."))
		return
	}
	ubicaciones, err := h.catalogosRepo.Ubicaciones(ctx)
	if err != nil {
		h.logger.Error("no se pudieron leer las ubicaciones", "error", err)
		writeJSON(w, http.StatusInternalServerError, errorBody("ERROR_PERSISTENCIA", "No se pudieron obtener los catálogos."))
		return
	}
	competencias, err := h.catalogosRepo.Competiciones(ctx)
	if err != nil {
		h.logger.Error("no se pudieron leer las competencias", "error", err)
		writeJSON(w, http.StatusInternalServerError, errorBody("ERROR_PERSISTENCIA", "No se pudieron obtener los catálogos."))
		return
	}
	motivos, err := h.catalogosRepo.Motivos(ctx)
	if err != nil {
		h.logger.Error("no se pudieron leer los motivos", "error", err)
		writeJSON(w, http.StatusInternalServerError, errorBody("ERROR_PERSISTENCIA", "No se pudieron obtener los catálogos."))
		return
	}

	evaluadores := []domain.Evaluador{}
	if h.solicitudes != nil {
		evaluadores, err = h.solicitudes.Evaluadores(ctx)
		if err != nil {
			h.logger.Error("no se pudieron leer los evaluadores", "error", err)
			writeJSON(w, http.StatusInternalServerError, errorBody("ERROR_PERSISTENCIA", "No se pudieron obtener los catálogos."))
			return
		}
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data": catalogosResponse{
			Evaluadores:  evaluadores,
			Familias:     noNulo(familias),
			Estados:      noNuloEstados(estados),
			Reclutadores: noNulo(reclutadores),
			Ubicaciones:  noNulo(ubicaciones),
			Competencias: noNulo(competencias),
			Motivos:      noNulo(motivos),
		},
	})
}

// metricas responde GET /api/metricas con datos reales (REQ-API-25).
func (h *handler) metricas(w http.ResponseWriter, r *http.Request) {
	usuario, ok := auth.UsuarioDesde(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, errorBody("NO_AUTENTICADO", "Sesión no disponible."))
		return
	}
	if !domain.Puede(usuario.Rol, domain.PermisoMetricasVer) {
		writeJSON(w, http.StatusForbidden, errorBody("SIN_PERMISOS", "No tienes permiso para ver las métricas."))
		return
	}
	if h.metricasRepo == nil {
		writeJSON(w, http.StatusServiceUnavailable, errorBody("NO_CONFIGURADO", "Las métricas no están disponibles."))
		return
	}

	desde, hasta, err := rangoFechas(r)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, errorBody("VALIDACION", err.Error()))
		return
	}

	resumen, err := h.metricasRepo.Calcular(r.Context(), desde, hasta)
	if err != nil {
		h.logger.Error("no se pudieron calcular las métricas", "error", err)
		writeJSON(w, http.StatusInternalServerError, errorBody("ERROR_PERSISTENCIA", "No se pudieron obtener las métricas."))
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"data": resumen})
}

// rangoFechas lee el rango de fechas de la query string.
func rangoFechas(r *http.Request) (desde, hasta time.Time, err error) {
	query := r.URL.Query()
	if crudo := query.Get("desde"); crudo != "" {
		desde, err = time.Parse("2006-01-02", crudo)
		if err != nil {
			return desde, hasta, errorRango("desde")
		}
	}
	if crudo := query.Get("hasta"); crudo != "" {
		hasta, err = time.Parse("2006-01-02", crudo)
		if err != nil {
			return desde, hasta, errorRango("hasta")
		}
	}
	return desde, hasta, nil
}

type errorRangoMsg string

func (e errorRangoMsg) Error() string {
	return "la fecha " + string(e) + " debe tener formato AAAA-MM-DD"
}

func errorRango(campo string) error {
	return errorRangoMsg(campo)
}

// noNulo evita devolver null en listas vacías.
func noNulo(valores []string) []string {
	if valores == nil {
		return []string{}
	}
	return valores
}

// noNuloEstados evita devolver null en listas vacías.
func noNuloEstados(estados []domain.EstadoCatalogo) []domain.EstadoCatalogo {
	if estados == nil {
		return []domain.EstadoCatalogo{}
	}
	return estados
}
