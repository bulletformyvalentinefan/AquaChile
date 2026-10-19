package api

import (
	"errors"
	"io"
	"net"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// maxCuerpoPublico acota el cuerpo del formulario público (CV + campos).
const maxCuerpoPublico = domain.TamanoMaximoCV + (1 << 20)

type familiasResponse struct {
	Familias []string `json:"familias"`
	Total    int      `json:"total"`
}

// validacionResponse extiende el sobre de error con el detalle por campo.
type validacionResponse struct {
	Error  errorDetail       `json:"error"`
	Campos map[string]string `json:"campos,omitempty"`
}

type postulacionResponse struct {
	ID        string `json:"id"`
	Estado    string `json:"estado"`
	ExpiresAt string `json:"expires_at"`
}

// familiasPublicas expone el catálogo de familias de cargo del formulario.
func (h *handler) familiasPublicas(w http.ResponseWriter, _ *http.Request) {
	familias := make([]string, len(domain.FamiliasCanonicas))
	copy(familias, domain.FamiliasCanonicas)
	writeJSON(w, http.StatusOK, familiasResponse{Familias: familias, Total: len(familias)})
}

// crearPostulacionPublica recibe el formulario, valida, hashea PII y persiste.
func (h *handler) crearPostulacionPublica(w http.ResponseWriter, r *http.Request) {
	ip := ipDe(r)
	if h.limitador != nil {
		if permitido, espera := h.limitador.Permitir(ip); !permitido {
			w.Header().Set("Retry-After", strconv.Itoa(int(espera.Seconds())+1))
			writeJSON(w, http.StatusTooManyRequests, errorBody("LIMITE_EXCEDIDO", "Demasiadas postulaciones. Intenta más tarde."))
			return
		}
	}

	if h.postulaciones == nil || h.almacen == nil || strings.TrimSpace(h.piiSecret) == "" {
		writeJSON(w, http.StatusServiceUnavailable, errorBody("PUBLICO_NO_CONFIGURADO", "El formulario público no está disponible."))
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxCuerpoPublico)
	if err := r.ParseMultipartForm(2 << 20); err != nil {
		writeJSON(w, http.StatusBadRequest, errorBody("SOLICITUD_INVALIDA", "No se pudo leer el formulario."))
		return
	}
	defer func() {
		if r.MultipartForm != nil {
			_ = r.MultipartForm.RemoveAll()
		}
	}()

	entrada := domain.EntradaPostulacion{
		NombreCompleto: r.FormValue("nombre_completo"),
		Correo:         r.FormValue("correo"),
		CargoInteres:   r.FormValue("cargo_interes"),
		FamiliaCargo:   r.FormValue("familia_cargo"),
		Consentimiento: parseBooleano(r.FormValue("consentimiento")),
		Trampa:         r.FormValue("trampa"),
		IdempotencyKey: claveIdempotencia(r),
	}

	// Honeypot: un bot que rellena el campo oculto recibe 202 y se descarta.
	if strings.TrimSpace(entrada.Trampa) != "" {
		writeJSON(w, http.StatusAccepted, map[string]string{"estado": "RECIBIDA"})
		return
	}

	documento, err := leerCV(r)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, validacionResponse{
			Error:  errorDetail{Code: "ARCHIVO_INVALIDO", Message: err.Error()},
			Campos: map[string]string{"cv": err.Error()},
		})
		return
	}
	entrada.Documento = documento

	if errores := entrada.Validar(); errores != nil {
		writeJSON(w, http.StatusUnprocessableEntity, validacionResponse{
			Error:  errorDetail{Code: "VALIDACION", Message: errores.Error()},
			Campos: errores,
		})
		return
	}

	correoHash, err := domain.HashPII(entrada.Correo, h.piiSecret)
	if err != nil {
		writeJSON(w, http.StatusServiceUnavailable, errorBody("PUBLICO_NO_CONFIGURADO", "El formulario público no está disponible."))
		return
	}
	ipHash, err := domain.HashPII(ip, h.piiSecret)
	if err != nil {
		writeJSON(w, http.StatusServiceUnavailable, errorBody("PUBLICO_NO_CONFIGURADO", "El formulario público no está disponible."))
		return
	}

	if entrada.IdempotencyKey != "" {
		if existente, ok := h.postulaciones.PorIdempotencyKey(r.Context(), entrada.IdempotencyKey); ok {
			writeJSON(w, http.StatusOK, respuestaPostulacion(existente))
			return
		}
	}

	ahora := h.ahora()
	nueva := domain.PostulacionPublica{
		ID:             domain.NewID(),
		NombreCompleto: strings.TrimSpace(entrada.NombreCompleto),
		CorreoHash:     correoHash,
		IPHash:         ipHash,
		CargoInteres:   strings.TrimSpace(entrada.CargoInteres),
		FamiliaCargo:   canonicalFamilia(entrada.FamiliaCargo),
		Estado:         domain.PostulacionPendiente,
		IdempotencyKey: entrada.IdempotencyKey,
		Documento:      documento,
		CreatedAt:      ahora,
		ExpiresAt:      ahora.Add(domain.VigenciaPostulacion),
	}

	// El CV va al bucket privado antes de confirmar: sin archivo guardado no
	// se anuncia recepción (DEV-03). La ruta no incluye datos personales.
	cv := domain.Documento{
		ID:             domain.NewID(),
		Tipo:           domain.DocumentoTipoCV,
		Bucket:         h.config.Buckets.CV,
		StoragePath:    "postulaciones/" + nueva.ID.String() + "/cv-" + domain.NewID().String() + strings.ToLower(filepath.Ext(documento.Nombre)),
		NombreOriginal: documento.Nombre,
		Mime:           domain.MimeDe(documento.Nombre),
		Bytes:          documento.Bytes,
	}
	if err := h.almacen.Subir(r.Context(), cv.Bucket, cv.StoragePath, cv.Mime, documento.Contenido); err != nil {
		h.logger.Error("no se pudo guardar el CV", "error", err, "request_id", RequestIDFromContext(r.Context()))
		writeJSON(w, http.StatusBadGateway, errorBody("ALMACENAMIENTO", "No se pudo guardar el CV. Intenta de nuevo."))
		return
	}
	nueva.CV = &cv

	guardada, err := h.postulaciones.Crear(r.Context(), nueva)
	if err != nil {
		h.revertirSubidas([]domain.Documento{cv})
		h.logger.Error("no se pudo guardar la postulación",
			"error", err,
			"request_id", RequestIDFromContext(r.Context()),
		)
		writeJSON(w, http.StatusInternalServerError, errorBody("ERROR_INTERNO", "No se pudo registrar la postulación."))
		return
	}
	if guardada.ID != nueva.ID {
		// Otra petición con la misma clave de idempotencia ganó la carrera:
		// su CV es el que vale y el nuestro queda huérfano.
		h.revertirSubidas([]domain.Documento{cv})
	}

	writeJSON(w, http.StatusCreated, respuestaPostulacion(guardada))
}

func respuestaPostulacion(postulacion domain.PostulacionPublica) postulacionResponse {
	return postulacionResponse{
		ID:        postulacion.ID.String(),
		Estado:    string(postulacion.Estado),
		ExpiresAt: postulacion.ExpiresAt.UTC().Format(time.RFC3339),
	}
}

// leerCV exige el archivo `cv` y lo valida contra el catálogo del dominio.
func leerCV(r *http.Request) (domain.DocumentoCV, error) {
	archivo, cabecera, err := r.FormFile("cv")
	if err != nil {
		return domain.DocumentoCV{}, errors.New("el CV es obligatorio")
	}
	defer func() { _ = archivo.Close() }()

	contenido, err := io.ReadAll(io.LimitReader(archivo, domain.TamanoMaximoCV+1))
	if err != nil {
		return domain.DocumentoCV{}, errors.New("no se pudo leer el CV")
	}
	if err := domain.ValidarCV(cabecera.Filename, cabecera.Header.Get("Content-Type"), contenido); err != nil {
		return domain.DocumentoCV{}, err
	}

	return domain.DocumentoCV{
		Nombre:    filepath.Base(cabecera.Filename),
		Mime:      cabecera.Header.Get("Content-Type"),
		Bytes:     int64(len(contenido)),
		Contenido: contenido,
	}, nil
}

func claveIdempotencia(r *http.Request) string {
	if clave := strings.TrimSpace(r.Header.Get("Idempotency-Key")); clave != "" {
		return clave
	}
	return strings.TrimSpace(r.FormValue("idempotency_key"))
}

func parseBooleano(raw string) bool {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "true", "1", "on", "si", "sí", "yes":
		return true
	}
	return false
}

// ipDe toma la primera IP de X-Forwarded-For o el host remoto.
func ipDe(r *http.Request) string {
	if reenviado := strings.TrimSpace(r.Header.Get("X-Forwarded-For")); reenviado != "" {
		if coma := strings.IndexByte(reenviado, ','); coma >= 0 {
			return strings.TrimSpace(reenviado[:coma])
		}
		return reenviado
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

// canonicalFamilia devuelve la forma canónica del catálogo; si no calza,
// devuelve el valor original (la validación ya lo habría rechazado).
func canonicalFamilia(nombre string) string {
	if familia, ok := domain.FamiliaCanonica(nombre); ok {
		return familia
	}
	return nombre
}
