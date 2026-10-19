package domain

import (
	"fmt"
	"net/mail"
	"sort"
	"strings"
	"time"
)

// EstadoPostulacion refleja el enum estado_postulacion de Postgres.
type EstadoPostulacion string

const (
	PostulacionPendiente EstadoPostulacion = "PENDIENTE"
	PostulacionAceptada  EstadoPostulacion = "ACEPTADA"
	PostulacionRechazada EstadoPostulacion = "RECHAZADA"
	PostulacionExpirada  EstadoPostulacion = "EXPIRADA"
)

// VigenciaPostulacion es el TTL de una postulación pública.
const VigenciaPostulacion = 15 * 24 * time.Hour

// DocumentoCV es el CV ya validado. Contenido solo viaja entre el handler y el
// almacenamiento privado: la base guarda la metadata y la ruta en Storage.
type DocumentoCV struct {
	Nombre    string
	Mime      string
	Bytes     int64
	Contenido []byte
}

// EntradaPostulacion son los campos del formulario público antes de persistir.
type EntradaPostulacion struct {
	NombreCompleto string
	Correo         string
	CargoInteres   string
	FamiliaCargo   string
	Consentimiento bool
	Trampa         string // honeypot: si trae valor, es un bot
	IdempotencyKey string
	Documento      DocumentoCV
}

// PostulacionPublica es el registro persistido, sin PII en claro.
type PostulacionPublica struct {
	ID             ID
	NombreCompleto string
	CorreoHash     string
	IPHash         string
	CargoInteres   string
	FamiliaCargo   string
	Estado         EstadoPostulacion
	IdempotencyKey string
	Documento      DocumentoCV
	// CV es la metadata del archivo ya subido a Storage; se registra en la
	// misma transacción que la postulación.
	CV        *Documento
	CreatedAt time.Time
	ExpiresAt time.Time
}

// ErroresDeValidacion agrupa los mensajes de error por campo.
type ErroresDeValidacion map[string]string

// Error resume los campos inválidos en un texto legible.
func (e ErroresDeValidacion) Error() string {
	campos := make([]string, 0, len(e))
	for campo := range e {
		campos = append(campos, campo)
	}
	sort.Strings(campos)
	return "campos inválidos: " + strings.Join(campos, ", ")
}

// Validar revisa los campos del formulario (el CV se valida aparte).
func (e EntradaPostulacion) Validar() ErroresDeValidacion {
	errores := ErroresDeValidacion{}

	if len(strings.TrimSpace(e.NombreCompleto)) < 3 {
		errores["nombre_completo"] = "Debe tener al menos 3 caracteres."
	}
	if !correoValido(e.Correo) {
		errores["correo"] = "Debe ser un correo válido."
	}
	if len(strings.TrimSpace(e.CargoInteres)) < 3 {
		errores["cargo_interes"] = "Debe tener al menos 3 caracteres."
	}
	if !EsFamiliaValida(e.FamiliaCargo) {
		errores["familia_cargo"] = "Debe pertenecer al catálogo de familias."
	}
	if !e.Consentimiento {
		errores["consentimiento"] = "Debe aceptar el tratamiento de datos."
	}

	if len(errores) == 0 {
		return nil
	}
	return errores
}

func correoValido(correo string) bool {
	correo = strings.TrimSpace(correo)
	if correo == "" || !strings.Contains(correo, "@") {
		return false
	}
	_, err := mail.ParseAddress(correo)
	return err == nil
}

// String evita exponer PII en logs accidentales.
func (p PostulacionPublica) String() string {
	return fmt.Sprintf("PostulacionPublica{id=%s, estado=%s}", p.ID, p.Estado)
}
