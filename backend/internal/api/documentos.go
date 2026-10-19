package api

import (
	"encoding/csv"
	"mime"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// listarDocumentos responde GET /api/solicitudes/{id}/documentos
// (REQ-API-21): metadata sin rutas internas ni bytes.
func (h *handler) listarDocumentos(w http.ResponseWriter, r *http.Request) {
	solicitud, _, ok := h.solicitudAutorizada(w, r)
	if !ok {
		return
	}
	if h.documentos == nil {
		noConfigurado(w, "Los documentos")
		return
	}
	documentos, err := h.documentos.DeSolicitud(r.Context(), solicitud.ID)
	if err != nil {
		h.responderError(w, r, err, "No se pudieron obtener los documentos.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": vistasDocumentos(documentos)})
}

// descargarDocumento responde GET /api/documentos/{id}/download
// (REQ-API-23). Autoriza en cada petición contra la solicitud o el triaje y
// sirve los bytes desde el bucket privado: conocer el ID no basta.
func (h *handler) descargarDocumento(w http.ResponseWriter, r *http.Request) {
	usuario, ok := usuarioConPermiso(w, r)
	if !ok {
		return
	}
	id, ok := idDeRuta(w, r, "id")
	if !ok {
		return
	}
	if h.documentos == nil || h.almacen == nil {
		noConfigurado(w, "La descarga de documentos")
		return
	}
	documento, err := h.documentos.PorID(r.Context(), id)
	if err == nil {
		err = h.autorizarDocumento(r, usuario, documento)
	}
	if err != nil {
		h.responderError(w, r, err, "No se pudo obtener el documento.")
		return
	}
	contenido, err := h.almacen.Descargar(r.Context(), documento.Bucket, documento.StoragePath)
	if err != nil {
		h.responderError(w, r, err, "No se pudo leer el documento.")
		return
	}

	w.Header().Set("Content-Type", documento.Mime)
	w.Header().Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": documento.NombreOriginal}))
	w.Header().Set("Content-Length", strconv.Itoa(len(contenido)))
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(contenido)
}

// autorizarDocumento responde ErrNoEncontrado si el usuario no puede ver el
// documento, para no confirmar su existencia.
func (h *handler) autorizarDocumento(r *http.Request, usuario domain.Usuario, documento domain.Documento) error {
	if documento.SolicitudID != nil && h.solicitudes != nil {
		solicitud, err := h.solicitudes.PorID(r.Context(), *documento.SolicitudID)
		if err != nil {
			return err
		}
		if domain.PuedeVerSolicitud(usuario, solicitud) {
			return nil
		}
		return domain.ErrNoEncontrado
	}
	if documento.PostulacionID != nil && domain.Puede(usuario.Rol, domain.PermisoPostulacionAceptar) {
		return nil
	}
	return domain.ErrNoEncontrado
}

// exportarSolicitudes responde GET /api/solicitudes/export.csv (REQ-API-17)
// con los mismos filtros y alcance por rol de la bandeja.
func (h *handler) exportarSolicitudes(w http.ResponseWriter, r *http.Request) {
	usuario, ok := usuarioConPermiso(w, r, domain.PermisoSolicitudCrear, domain.PermisoSolicitudVerTodas)
	if !ok {
		return
	}
	if h.solicitudesListado == nil {
		noConfigurado(w, "La exportación")
		return
	}
	filtro := domain.FiltroSolicitud{
		Estado:     strings.TrimSpace(r.URL.Query().Get("estado")),
		Familia:    strings.TrimSpace(r.URL.Query().Get("familia")),
		Reclutador: strings.TrimSpace(r.URL.Query().Get("reclutador")),
		Categoria:  strings.TrimSpace(r.URL.Query().Get("categoria")),
		Busqueda:   strings.TrimSpace(r.URL.Query().Get("q")),
		PerPage:    100,
	}

	var todas []domain.Solicitud
	for pagina := 1; pagina <= 100; pagina++ {
		filtro.Page = pagina
		lote, total, err := h.solicitudesListado.Listar(r.Context(), usuario, filtro)
		if err != nil {
			h.responderError(w, r, err, "No se pudo exportar la bandeja.")
			return
		}
		todas = append(todas, lote...)
		if len(lote) == 0 || len(todas) >= total {
			break
		}
	}

	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="solicitudes-`+time.Now().UTC().Format("2006-01-02")+`.csv"`)
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusOK)
	// BOM para que Excel reconozca UTF-8; ';' es el separador de Excel es-CL.
	_, _ = w.Write([]byte{0xEF, 0xBB, 0xBF})
	escritor := csv.NewWriter(w)
	escritor.Comma = ';'
	_ = escritor.Write([]string{"ID", "Candidato", "Cargo", "Familia", "Ubicación", "Reclutador", "Analista",
		"CECO", "Origen", "Estado", "Fecha solicitud", "Fecha envío", "Categoría"})
	for _, s := range todas {
		vista := vistaDeSolicitud(s)
		envio := ""
		if vista.FechaEnvio != nil {
			envio = *vista.FechaEnvio
		}
		_ = escritor.Write(celdasSeguras(vista.ID, s.Nombre, s.Cargo, s.Familia, s.Ubicacion, s.Reclutador,
			s.AnalistaNombre, s.CECO, s.Origen, string(s.Estado), vista.FechaSolicitud, envio, s.Categoria))
	}
	escritor.Flush()
}

// celdasSeguras neutraliza la inyección de fórmulas: una celda que empieza
// con =, +, -, @, tab o retorno se prefija con comilla simple (OWASP CSV
// Injection). El escape de comillas y separadores lo hace encoding/csv.
func celdasSeguras(valores ...string) []string {
	celdas := make([]string, len(valores))
	for i, valor := range valores {
		if valor != "" && strings.ContainsRune("=+-@\t\r", rune(valor[0])) {
			valor = "'" + valor
		}
		celdas[i] = valor
	}
	return celdas
}
