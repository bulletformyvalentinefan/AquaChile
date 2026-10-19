package domain

import "time"

// EstadoFlujo refleja el enum estado_flujo_tipo de Postgres.
type EstadoFlujo string

const (
	FlujoEvaluacionRecibida  EstadoFlujo = "Evaluacion_Recibida"
	FlujoEntrevistaAgendada  EstadoFlujo = "Entrevista_Agendada"
	FlujoEntrevistaRealizada EstadoFlujo = "Entrevista_Realizada"
	FlujoInformeEnviado      EstadoFlujo = "Informe_Enviado"
)

// Solicitud es la vista de una solicitud de evaluación que consume el frontend.
// Las escrituras pasan por SolicitudRepositorio y las funciones transaccionales.
type Solicitud struct {
	ID                  ID
	CandidatoID         *ID
	PostulacionID       *ID
	Nombre              string
	Reclutador          string
	AnalistaID          *ID
	AnalistaNombre      string
	EvaluadorID         *ID
	EvaluadorNombre     string
	// Asignados son los evaluadores de la tabla asignaciones.
	Asignados           []ID
	Origen              string
	Familia             string
	Cargo               string
	Ubicacion           string
	Unidad              string
	CECO                string
	RequiereReferencias bool
	Referido            bool
	Aspectos            string
	DocumentoRef        string
	Estado              EstadoFlujo
	FechaSolicitud      time.Time
	FechaEntrevista     *time.Time
	FechaEnvio          *time.Time
	Categoria           string
	Ajuste              string
	Version             int
}

// FiltroSolicitud acota la lista de solicitudes por rol y estado. Categoria
// acepta "__vacia" para las que aún no tienen categoría final.
type FiltroSolicitud struct {
	Estado     string
	Familia    string
	Reclutador string
	Categoria  string
	Busqueda   string
	Page       int
	PerPage    int
}

// CategoriaVacia filtra las solicitudes sin categoría final.
const CategoriaVacia = "__vacia"

// FiltroPostulacion acota la lista de postulaciones del triaje.
type FiltroPostulacion struct {
	Estado   string
	Busqueda string
	Page     int
	PerPage  int
}

// Paginacion normaliza la paginación pedida y devuelve los límites seguros.
func (f FiltroSolicitud) Paginacion() (page, perPage, offset int) {
	return normalizarPaginacion(f.Page, f.PerPage)
}

// Paginacion normaliza la paginación pedida y devuelve los límites seguros.
func (f FiltroPostulacion) Paginacion() (page, perPage, offset int) {
	return normalizarPaginacion(f.Page, f.PerPage)
}

func normalizarPaginacion(page, perPage int) (int, int, int) {
	if page < 1 {
		page = 1
	}
	if perPage < 1 {
		perPage = 25
	}
	if perPage > 100 {
		perPage = 100
	}
	return page, perPage, (page - 1) * perPage
}

// VistaPostulacion es la vista de una postulación pública. No expone hashes
// de correo ni IP: el backend los omite deliberadamente (REQ-SEC-08).
type VistaPostulacion struct {
	ID             ID
	NombreCompleto string
	CargoInteres   string
	FamiliaCargo   string
	CVRef          *string
	Estado         EstadoPostulacion
	MotivoRechazo  string
	CreatedAt      time.Time
	ExpiresAt      time.Time
	DecidedBy      *ID
	DecidedAt      *time.Time
	// SLAVencido indica que la postulación lleva más de dos días pendiente.
	SLAVencido bool
}

// SLAVentana es el plazo máximo de respuesta de una postulación pendiente.
const SLAVentana = 2 * 24 * time.Hour
