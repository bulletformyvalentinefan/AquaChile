package api

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/auth"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// metaPaginacion es la envoltura de paginación que exige el contrato.
type metaPaginacion struct {
	Page    int `json:"page"`
	PerPage int `json:"perPage"`
	Total   int `json:"total"`
	Pages   int `json:"pages"`
}

// vistaPostulacion es el contrato de una postulación en la lista del triaje.
// Los hashes de correo e IP no se exponen al navegador (REQ-SEC-08).
type vistaPostulacion struct {
	ID             string  `json:"id"`
	NombreCompleto string  `json:"nombre_completo"`
	CargoInteres   string  `json:"cargo_interes"`
	FamiliaCargo   string  `json:"familia_cargo"`
	CVRef          *string `json:"cv_ref"`
	Estado         string  `json:"estado"`
	MotivoRechazo  string  `json:"motivo_rechazo"`
	CreatedAt      string  `json:"created_at"`
	ExpiresAt      string  `json:"expires_at"`
	SLAVencido     bool    `json:"sla_vencido"`
}

// vistaSolicitud es el contrato de una solicitud en la bandeja.
type vistaSolicitud struct {
	ID                  string  `json:"id"`
	PostulacionID       *string `json:"postulacion_id"`
	Nombre              string  `json:"nombre"`
	Reclutador          string  `json:"reclutador"`
	AnalistaID          *string `json:"analista_id"`
	AnalistaNombre      string  `json:"analista_nombre"`
	EvaluadorID         *string `json:"evaluador_id"`
	EvaluadorNombre     string  `json:"evaluador_nombre"`
	Origen              string  `json:"origen"`
	Familia             string  `json:"familia"`
	Cargo               string  `json:"cargo"`
	Ubicacion           string  `json:"ubicacion"`
	Unidad              string  `json:"unidad"`
	CECO                string  `json:"ceco"`
	RequiereReferencias bool    `json:"requiere_referencias"`
	Referido            bool    `json:"referido"`
	Aspectos            string  `json:"aspectos"`
	DocumentoRef        string  `json:"documento_ref"`
	Estado              string  `json:"estado"`
	FechaSolicitud      string  `json:"fecha_solicitud"`
	FechaEntrevista     *string `json:"fecha_entrevista"`
	FechaEnvio          *string `json:"fecha_envio"`
	Categoria           string  `json:"categoria"`
	Ajuste              string  `json:"ajuste"`
	Version             int     `json:"version"`
}

// listarPostulaciones responde GET /api/postulaciones (REQ-API-07).
func (h *handler) listarPostulaciones(w http.ResponseWriter, r *http.Request) {
	usuario, ok := auth.UsuarioDesde(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, errorBody("NO_AUTENTICADO", "Sesión no disponible."))
		return
	}
	if !domain.Puede(usuario.Rol, domain.PermisoPostulacionAceptar) {
		writeJSON(w, http.StatusForbidden, errorBody("SIN_PERMISOS", "No tienes permiso para ver las postulaciones."))
		return
	}
	if h.postulacionesListado == nil {
		writeJSON(w, http.StatusServiceUnavailable, errorBody("NO_CONFIGURADO", "El triaje no está disponible."))
		return
	}

	filtro := domain.FiltroPostulacion{
		Estado:   strings.TrimSpace(r.URL.Query().Get("estado")),
		Busqueda: strings.TrimSpace(r.URL.Query().Get("q")),
		Page:     enteroQuery(r, "page", 1),
		PerPage:  enteroQuery(r, "perPage", 25),
	}

	vistas, total, err := h.postulacionesListado.Listar(r.Context(), filtro)
	if err != nil {
		h.logger.Error("no se pudieron listar las postulaciones", "error", err,
			"request_id", RequestIDFromContext(r.Context()))
		writeJSON(w, http.StatusInternalServerError, errorBody("ERROR_PERSISTENCIA", "No se pudieron obtener las postulaciones."))
		return
	}

	page, perPage, _ := filtro.Paginacion()
	datos := make([]vistaPostulacion, 0, len(vistas))
	for _, vista := range vistas {
		datos = append(datos, vistaPostulacion{
			ID:             vista.ID.String(),
			NombreCompleto: vista.NombreCompleto,
			CargoInteres:   vista.CargoInteres,
			FamiliaCargo:   vista.FamiliaCargo,
			CVRef:          vista.CVRef,
			Estado:         string(vista.Estado),
			MotivoRechazo:  vista.MotivoRechazo,
			CreatedAt:      vista.CreatedAt.UTC().Format(time.RFC3339),
			ExpiresAt:      vista.ExpiresAt.UTC().Format(time.RFC3339),
			SLAVencido:     vista.SLAVencido,
		})
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data": datos,
		"meta": metaPaginacion{
			Page:    page,
			PerPage: perPage,
			Total:   total,
			Pages:   paginas(total, perPage),
		},
	})
}

// listarSolicitudes responde GET /api/solicitudes (REQ-API-11).
func (h *handler) listarSolicitudes(w http.ResponseWriter, r *http.Request) {
	usuario, ok := auth.UsuarioDesde(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, errorBody("NO_AUTENTICADO", "Sesión no disponible."))
		return
	}
	if h.solicitudesListado == nil {
		writeJSON(w, http.StatusServiceUnavailable, errorBody("NO_CONFIGURADO", "La bandeja no está disponible."))
		return
	}

	filtro := domain.FiltroSolicitud{
		Estado:     strings.TrimSpace(r.URL.Query().Get("estado")),
		Familia:    strings.TrimSpace(r.URL.Query().Get("familia")),
		Reclutador: strings.TrimSpace(r.URL.Query().Get("reclutador")),
		Categoria:  strings.TrimSpace(r.URL.Query().Get("categoria")),
		Busqueda:   strings.TrimSpace(r.URL.Query().Get("q")),
		Page:       enteroQuery(r, "page", 1),
		PerPage:    enteroQuery(r, "perPage", 25),
	}

	solicitudes, total, err := h.solicitudesListado.Listar(r.Context(), usuario, filtro)
	if err != nil {
		h.logger.Error("no se pudieron listar las solicitudes", "error", err,
			"request_id", RequestIDFromContext(r.Context()))
		writeJSON(w, http.StatusInternalServerError, errorBody("ERROR_PERSISTENCIA", "No se pudieron obtener las solicitudes."))
		return
	}

	page, perPage, _ := filtro.Paginacion()
	datos := make([]vistaSolicitud, 0, len(solicitudes))
	for _, solicitud := range solicitudes {
		datos = append(datos, vistaDeSolicitud(solicitud))
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data": datos,
		"meta": metaPaginacion{
			Page:    page,
			PerPage: perPage,
			Total:   total,
			Pages:   paginas(total, perPage),
		},
	})
}

// vistaDeSolicitud arma el contrato JSON de una solicitud.
func vistaDeSolicitud(solicitud domain.Solicitud) vistaSolicitud {
	return vistaSolicitud{
		ID:                  solicitud.ID.String(),
		PostulacionID:       idOpcional(solicitud.PostulacionID),
		Nombre:              solicitud.Nombre,
		Reclutador:          solicitud.Reclutador,
		AnalistaID:          idOpcional(solicitud.AnalistaID),
		AnalistaNombre:      solicitud.AnalistaNombre,
		EvaluadorID:         idOpcional(solicitud.EvaluadorID),
		EvaluadorNombre:     solicitud.EvaluadorNombre,
		Origen:              solicitud.Origen,
		Familia:             solicitud.Familia,
		Cargo:               solicitud.Cargo,
		Ubicacion:           solicitud.Ubicacion,
		Unidad:              solicitud.Unidad,
		CECO:                solicitud.CECO,
		RequiereReferencias: solicitud.RequiereReferencias,
		Referido:            solicitud.Referido,
		Aspectos:            solicitud.Aspectos,
		DocumentoRef:        solicitud.DocumentoRef,
		Estado:              string(solicitud.Estado),
		FechaSolicitud:      solicitud.FechaSolicitud.UTC().Format("2006-01-02"),
		FechaEntrevista:     tiempoOpcional(solicitud.FechaEntrevista),
		FechaEnvio:          fechaOpcional(solicitud.FechaEnvio),
		Categoria:           solicitud.Categoria,
		Ajuste:              solicitud.Ajuste,
		Version:             solicitud.Version,
	}
}

// fechaOpcional formatea una fecha calendario opcional como AAAA-MM-DD.
func fechaOpcional(t *time.Time) *string {
	if t == nil {
		return nil
	}
	valor := t.UTC().Format("2006-01-02")
	return &valor
}

// idOpcional convierte un ID opcional a string, o nil si no está.
func idOpcional(id *domain.ID) *string {
	if id == nil {
		return nil
	}
	valor := id.String()
	return &valor
}

// tiempoOpcional formatea una fecha opcional en ISO-8601 UTC.
func tiempoOpcional(t *time.Time) *string {
	if t == nil {
		return nil
	}
	valor := t.UTC().Format(time.RFC3339)
	return &valor
}

// enteroQuery lee un entero de la query string con un valor por defecto.
func enteroQuery(r *http.Request, clave string, porDefecto int) int {
	raw := strings.TrimSpace(r.URL.Query().Get(clave))
	if raw == "" {
		return porDefecto
	}
	valor, err := strconv.Atoi(raw)
	if err != nil {
		return porDefecto
	}
	return valor
}

// paginas calcula el número de páginas del total.
func paginas(total, perPage int) int {
	if perPage <= 0 {
		return 0
	}
	cuantas := total / perPage
	if total%perPage != 0 {
		cuantas++
	}
	return cuantas
}
