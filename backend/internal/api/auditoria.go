package api

import (
	"net/http"
	"strings"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

type vistaEvento struct {
	ID          int64   `json:"id"`
	Actor       string  `json:"actor"`
	Entidad     string  `json:"entidad"`
	EntidadID   *string `json:"entidad_id"`
	Accion      string  `json:"accion"`
	SolicitudID *string `json:"solicitud_id"`
	FromEstado  string  `json:"from_estado"`
	ToEstado    string  `json:"to_estado"`
	CreatedAt   string  `json:"created_at"`
}

// listarEventos responde GET /api/eventos (REQ-API-26). Lectura para
// jefatura y admin; los eventos solo los escribe el servidor.
func (h *handler) listarEventos(w http.ResponseWriter, r *http.Request) {
	if _, ok := usuarioConPermiso(w, r, domain.PermisoAuditoriaVer); !ok {
		return
	}
	if h.eventos == nil {
		noConfigurado(w, "La auditoría")
		return
	}
	filtro := domain.FiltroEventos{Page: enteroQuery(r, "page", 1), PerPage: enteroQuery(r, "perPage", 50)}
	if crudo := strings.TrimSpace(r.URL.Query().Get("solicitud")); crudo != "" {
		id, err := domain.ParseID(crudo)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, errorBody("ID_INVALIDO", "El identificador debe ser un UUID."))
			return
		}
		filtro.SolicitudID = &id
	}
	eventos, total, err := h.eventos.Listar(r.Context(), filtro)
	if err != nil {
		h.responderError(w, r, err, "No se pudo obtener la auditoría.")
		return
	}
	page, perPage, _ := filtro.Paginacion()
	datos := make([]vistaEvento, 0, len(eventos))
	for _, evento := range eventos {
		datos = append(datos, vistaEvento{
			ID:          evento.ID,
			Actor:       evento.ActorNombre,
			Entidad:     evento.Entidad,
			EntidadID:   idOpcional(evento.EntidadID),
			Accion:      evento.Accion,
			SolicitudID: idOpcional(evento.SolicitudID),
			FromEstado:  evento.FromEstado,
			ToEstado:    evento.ToEstado,
			CreatedAt:   evento.CreatedAt.UTC().Format(time.RFC3339),
		})
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"data": datos,
		"meta": metaPaginacion{Page: page, PerPage: perPage, Total: total, Pages: paginas(total, perPage)},
	})
}

type vistaNotificacion struct {
	ID          string  `json:"id"`
	Tipo        string  `json:"tipo"`
	Texto       string  `json:"texto"`
	SolicitudID *string `json:"solicitud_id"`
	Leida       bool    `json:"leida"`
	CreatedAt   string  `json:"created_at"`
}

func vistaDeNotificacion(notificacion domain.Notificacion) vistaNotificacion {
	return vistaNotificacion{
		ID:          notificacion.ID.String(),
		Tipo:        notificacion.Tipo,
		Texto:       notificacion.Texto,
		SolicitudID: idOpcional(notificacion.SolicitudID),
		Leida:       notificacion.LeidaAt != nil,
		CreatedAt:   notificacion.CreatedAt.UTC().Format(time.RFC3339),
	}
}

// listarNotificaciones responde GET /api/notificaciones (REQ-API-27): solo
// las del usuario de la sesión.
func (h *handler) listarNotificaciones(w http.ResponseWriter, r *http.Request) {
	usuario, ok := usuarioConPermiso(w, r)
	if !ok {
		return
	}
	if h.notificaciones == nil {
		noConfigurado(w, "Las notificaciones")
		return
	}
	notificaciones, err := h.notificaciones.Listar(r.Context(), usuario.ID)
	if err != nil {
		h.responderError(w, r, err, "No se pudieron obtener las notificaciones.")
		return
	}
	datos := make([]vistaNotificacion, 0, len(notificaciones))
	for _, notificacion := range notificaciones {
		datos = append(datos, vistaDeNotificacion(notificacion))
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": datos})
}

// leerNotificacion responde POST /api/notificaciones/{id}/leer (REQ-API-28).
func (h *handler) leerNotificacion(w http.ResponseWriter, r *http.Request) {
	usuario, ok := usuarioConPermiso(w, r)
	if !ok {
		return
	}
	id, ok := idDeRuta(w, r, "id")
	if !ok {
		return
	}
	if h.notificaciones == nil {
		noConfigurado(w, "Las notificaciones")
		return
	}
	notificacion, err := h.notificaciones.MarcarLeida(r.Context(), id, usuario.ID)
	if err != nil {
		h.responderError(w, r, err, "No se pudo marcar la notificación.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": vistaDeNotificacion(notificacion)})
}

// leerTodasNotificaciones responde POST /api/notificaciones/leer-todas
// (REQ-API-29).
func (h *handler) leerTodasNotificaciones(w http.ResponseWriter, r *http.Request) {
	usuario, ok := usuarioConPermiso(w, r)
	if !ok {
		return
	}
	if h.notificaciones == nil {
		noConfigurado(w, "Las notificaciones")
		return
	}
	if err := h.notificaciones.MarcarTodas(r.Context(), usuario.ID); err != nil {
		h.responderError(w, r, err, "No se pudieron marcar las notificaciones.")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
