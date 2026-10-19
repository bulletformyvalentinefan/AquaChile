package api

import (
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// vistaEvaluacion es el contrato del informe de selección.
type vistaEvaluacion struct {
	SolicitudID  string                      `json:"solicitud_id"`
	Notas        string                      `json:"notas"`
	Competencias []domain.PuntajeCompetencia `json:"competencias"`
	Evidencia    string                      `json:"evidencia"`
	Sintesis     string                      `json:"sintesis"`
	Fortalezas   string                      `json:"fortalezas"`
	Brechas      string                      `json:"brechas"`
	Ajuste       string                      `json:"ajuste"`
	Categoria    string                      `json:"categoria"`
	Estado       string                      `json:"estado"`
	AprobadaAt   *string                     `json:"aprobada_at"`
	UpdatedAt    string                      `json:"updated_at"`
}

func vistaDeEvaluacion(evaluacion domain.Evaluacion) vistaEvaluacion {
	return vistaEvaluacion{
		SolicitudID:  evaluacion.SolicitudID.String(),
		Notas:        evaluacion.Notas,
		Competencias: evaluacion.Competencias,
		Evidencia:    evaluacion.Evidencia,
		Sintesis:     evaluacion.Sintesis,
		Fortalezas:   evaluacion.Fortalezas,
		Brechas:      evaluacion.Brechas,
		Ajuste:       evaluacion.Ajuste,
		Categoria:    evaluacion.Categoria,
		Estado:       evaluacion.Estado,
		AprobadaAt:   tiempoOpcional(evaluacion.AprobadaAt),
		UpdatedAt:    evaluacion.UpdatedAt.UTC().Format(time.RFC3339Nano),
	}
}

// obtenerEvaluacion responde GET /api/solicitudes/{id}/evaluacion
// (REQ-API-18). Sin borrador todavía responde data: null.
func (h *handler) obtenerEvaluacion(w http.ResponseWriter, r *http.Request) {
	solicitud, _, ok := h.solicitudAutorizada(w, r)
	if !ok {
		return
	}
	if h.evaluaciones == nil {
		noConfigurado(w, "La evaluación")
		return
	}
	evaluacion, err := h.evaluaciones.Obtener(r.Context(), solicitud.ID)
	if errors.Is(err, domain.ErrNoEncontrado) {
		writeJSON(w, http.StatusOK, map[string]any{"data": nil})
		return
	}
	if err != nil {
		h.responderError(w, r, err, "No se pudo obtener la evaluación.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": vistaDeEvaluacion(evaluacion)})
}

// borradorRequest es el cuerpo de PUT /api/solicitudes/{id}/evaluacion.
// UpdatedAt es el valor leído; si la evaluación cambió después, 409.
type borradorRequest struct {
	Notas        string                      `json:"notas"`
	Competencias []domain.PuntajeCompetencia `json:"competencias"`
	Evidencia    string                      `json:"evidencia"`
	Sintesis     string                      `json:"sintesis"`
	Fortalezas   string                      `json:"fortalezas"`
	Brechas      string                      `json:"brechas"`
	Ajuste       string                      `json:"ajuste"`
	UpdatedAt    string                      `json:"updated_at"`
}

// guardarEvaluacion responde PUT /api/solicitudes/{id}/evaluacion
// (REQ-API-19): borrador persistente del evaluador asignado o admin.
func (h *handler) guardarEvaluacion(w http.ResponseWriter, r *http.Request) {
	solicitud, usuario, ok := h.solicitudAutorizada(w, r)
	if !ok {
		return
	}
	if !domain.Puede(usuario.Rol, domain.PermisoEvaluacionGuardar) || !domain.PuedeEvaluar(usuario, solicitud) {
		h.responderError(w, r, domain.ErrNoAutorizado, "")
		return
	}
	if h.evaluaciones == nil {
		noConfigurado(w, "La evaluación")
		return
	}
	var cuerpo borradorRequest
	if !leerJSON(w, r, &cuerpo) {
		return
	}
	borrador := domain.Evaluacion{
		SolicitudID:  solicitud.ID,
		Notas:        cuerpo.Notas,
		Competencias: cuerpo.Competencias,
		Evidencia:    cuerpo.Evidencia,
		Sintesis:     cuerpo.Sintesis,
		Fortalezas:   cuerpo.Fortalezas,
		Brechas:      cuerpo.Brechas,
		Ajuste:       strings.ToUpper(strings.TrimSpace(cuerpo.Ajuste)),
	}
	if borrador.Competencias == nil {
		borrador.Competencias = []domain.PuntajeCompetencia{}
	}
	if errores := borrador.ValidarBorrador(); errores != nil {
		h.responderError(w, r, errores, "")
		return
	}

	actual, err := h.evaluaciones.Obtener(r.Context(), solicitud.ID)
	switch {
	case errors.Is(err, domain.ErrNoEncontrado):
	case err != nil:
		h.responderError(w, r, err, "No se pudo obtener la evaluación.")
		return
	case cuerpo.UpdatedAt != "" && cuerpo.UpdatedAt != actual.UpdatedAt.UTC().Format(time.RFC3339Nano):
		h.responderError(w, r, domain.ErrConflicto, "")
		return
	}

	guardada, err := h.evaluaciones.Guardar(r.Context(), borrador, usuario.ID)
	if err != nil {
		h.responderError(w, r, err, "No se pudo guardar el borrador.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": vistaDeEvaluacion(guardada)})
}

// aprobarEvaluacion responde POST /api/solicitudes/{id}/evaluacion/aprobar
// (REQ-API-20). Exige rol, asignación, estado Entrevista_Realizada y el
// informe completo. No anuncia correos: solo persiste y notifica en la app.
func (h *handler) aprobarEvaluacion(w http.ResponseWriter, r *http.Request) {
	solicitud, usuario, ok := h.solicitudAutorizada(w, r)
	if !ok {
		return
	}
	if !domain.Puede(usuario.Rol, domain.PermisoEvaluacionAprobar) || !domain.PuedeEvaluar(usuario, solicitud) {
		h.responderError(w, r, domain.ErrNoAutorizado, "")
		return
	}
	if h.evaluaciones == nil {
		noConfigurado(w, "La evaluación")
		return
	}
	var cuerpo struct {
		Categoria string `json:"categoria"`
		Ajuste    string `json:"ajuste"`
	}
	if !leerJSON(w, r, &cuerpo) {
		return
	}
	if solicitud.Estado != domain.FlujoEntrevistaRealizada {
		writeJSON(w, http.StatusConflict, errorBody("ESTADO_INVALIDO",
			fmt.Sprintf("Solo se aprueba con la entrevista realizada (estado actual: %s).", strings.ReplaceAll(string(solicitud.Estado), "_", " "))))
		return
	}

	evaluacion, err := h.evaluaciones.Obtener(r.Context(), solicitud.ID)
	if errors.Is(err, domain.ErrNoEncontrado) {
		h.responderError(w, r, domain.ErroresDeValidacion{"evaluacion": "Guarda el borrador del informe antes de aprobar."}, "")
		return
	}
	if err != nil {
		h.responderError(w, r, err, "No se pudo obtener la evaluación.")
		return
	}
	if evaluacion.Estado == domain.EvaluacionAprobada {
		h.responderError(w, r, domain.ErrEstadoInvalido, "")
		return
	}
	if ajuste := strings.ToUpper(strings.TrimSpace(cuerpo.Ajuste)); ajuste != "" {
		evaluacion.Ajuste = ajuste
	}
	if errores := evaluacion.ValidarParaAprobar(strings.TrimSpace(cuerpo.Categoria)); errores != nil {
		h.responderError(w, r, errores, "")
		return
	}

	aprobada, err := h.evaluaciones.Aprobar(r.Context(), solicitud.ID, strings.TrimSpace(cuerpo.Categoria), evaluacion.Ajuste, usuario.ID)
	if err != nil {
		h.responderError(w, r, err, "No se pudo aprobar el informe.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": vistaDeSolicitud(aprobada)})
}
