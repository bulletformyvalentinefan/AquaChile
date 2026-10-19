package domain

import (
	"context"
	"strings"
	"time"
)

// TipoDocumento refleja el enum documento_tipo de Postgres.
type TipoDocumento string

const (
	DocumentoTipoCV         TipoDocumento = "cv"
	DocumentoTipoDescriptor TipoDocumento = "descriptor"
	DocumentoTipoInforme    TipoDocumento = "informe"
)

// ArchivoSubido es un archivo ya validado, listo para el almacenamiento.
type ArchivoSubido struct {
	Nombre    string
	Mime      string
	Contenido []byte
}

// Documento es la metadata de un archivo en Storage privado. Los bytes nunca
// pasan por la tabla; StoragePath no se expone al navegador.
type Documento struct {
	ID             ID
	SolicitudID    *ID
	PostulacionID  *ID
	Tipo           TipoDocumento
	Bucket         string
	StoragePath    string
	NombreOriginal string
	Mime           string
	Bytes          int64
	SubidoPor      *ID
	CreatedAt      time.Time
}

// NuevaSolicitud son los 12 campos del formulario interno (RF-SOL-01).
type NuevaSolicitud struct {
	Reclutador          string
	NombreCandidato     string
	Origen              string
	Familia             string
	Cargo               string
	Ubicacion           string
	RequiereReferencias *bool
	CECO                string
	Aspectos            string
	Referido            bool
	CV                  ArchivoSubido
	Descriptor          ArchivoSubido
}

// Normalizar aplica las convenciones del formulario: mayúsculas en nombre,
// cargo y aspectos, y la forma canónica de la familia.
func (n NuevaSolicitud) Normalizar() NuevaSolicitud {
	n.Reclutador = strings.TrimSpace(n.Reclutador)
	n.NombreCandidato = strings.ToUpper(strings.Join(strings.Fields(n.NombreCandidato), " "))
	n.Origen = strings.ToUpper(strings.TrimSpace(n.Origen))
	if familia, ok := FamiliaCanonica(n.Familia); ok {
		n.Familia = familia
	}
	n.Cargo = strings.ToUpper(strings.TrimSpace(n.Cargo))
	n.Ubicacion = strings.TrimSpace(n.Ubicacion)
	n.CECO = strings.TrimSpace(n.CECO)
	n.Aspectos = strings.ToUpper(strings.TrimSpace(n.Aspectos))
	return n
}

// Validar revisa los campos obligatorios y las reglas cruzadas (RF-SOL-02).
// Los archivos se validan aparte, al leerlos del multipart.
func (n NuevaSolicitud) Validar() ErroresDeValidacion {
	errores := ErroresDeValidacion{}
	if n.Reclutador == "" {
		errores["reclutador"] = "Selecciona un reclutador."
	}
	if len(n.NombreCandidato) < 3 {
		errores["nombre"] = "Debe tener al menos 3 caracteres."
	}
	if n.Origen != "EXTERNO" && n.Origen != "INTERNO" {
		errores["origen"] = "Debe ser EXTERNO o INTERNO."
	}
	if n.Origen == "INTERNO" && n.Referido {
		errores["referido"] = "Referido solo aplica a externos."
	}
	if !EsFamiliaValida(n.Familia) {
		errores["familia"] = "Debe pertenecer al catálogo de familias."
	}
	if len(n.Cargo) < 3 {
		errores["cargo"] = "Debe tener al menos 3 caracteres."
	}
	if n.Ubicacion == "" {
		errores["ubicacion"] = "Selecciona una ubicación."
	}
	if n.RequiereReferencias == nil {
		errores["requiere_referencias"] = "Indica si requiere referencias."
	}
	if n.CECO == "" {
		errores["ceco"] = "El CECO es obligatorio."
	}
	if len(errores) == 0 {
		return nil
	}
	return errores
}

// CambiosSolicitud son los campos editables desde la bandeja. Un puntero nil
// significa "sin cambio". El estado y la categoría no se editan aquí: tienen
// su propio flujo (transición y aprobación).
type CambiosSolicitud struct {
	Reclutador          *string
	Familia             *string
	Cargo               *string
	Ubicacion           *string
	Unidad              *string
	CECO                *string
	RequiereReferencias *bool
	Referido            *bool
	Aspectos            *string
	// FechaEntrevista vacía ("") limpia la fecha.
	FechaEntrevista *string
	EvaluadorID     *ID
}

// Vacio indica si no hay ningún campo que cambiar.
func (c CambiosSolicitud) Vacio() bool {
	return c.Reclutador == nil && c.Familia == nil && c.Cargo == nil && c.Ubicacion == nil &&
		c.Unidad == nil && c.CECO == nil && c.RequiereReferencias == nil && c.Referido == nil &&
		c.Aspectos == nil && c.FechaEntrevista == nil && c.EvaluadorID == nil
}

// Validar revisa los cambios contra la solicitud actual.
func (c CambiosSolicitud) Validar(actual Solicitud) ErroresDeValidacion {
	errores := ErroresDeValidacion{}
	if c.Reclutador != nil && strings.TrimSpace(*c.Reclutador) == "" {
		errores["reclutador"] = "No puede quedar vacío."
	}
	if c.Familia != nil && !EsFamiliaValida(*c.Familia) {
		errores["familia"] = "Debe pertenecer al catálogo de familias."
	}
	if c.Cargo != nil && len(strings.TrimSpace(*c.Cargo)) < 3 {
		errores["cargo"] = "Debe tener al menos 3 caracteres."
	}
	if c.Ubicacion != nil && strings.TrimSpace(*c.Ubicacion) == "" {
		errores["ubicacion"] = "No puede quedar vacía."
	}
	if c.CECO != nil && strings.TrimSpace(*c.CECO) == "" {
		errores["ceco"] = "No puede quedar vacío."
	}
	if c.Referido != nil && *c.Referido && actual.Origen == "INTERNO" {
		errores["referido"] = "Referido solo aplica a externos."
	}
	if c.FechaEntrevista != nil && *c.FechaEntrevista != "" {
		if _, err := time.Parse(time.RFC3339, *c.FechaEntrevista); err != nil {
			errores["fecha_entrevista"] = "Debe ser una fecha ISO-8601 (RFC 3339)."
		}
	}
	if len(errores) == 0 {
		return nil
	}
	return errores
}

// PuntajeCompetencia es la nota 1-5 de una competencia de la plantilla.
type PuntajeCompetencia struct {
	Competencia string `json:"competencia"`
	Puntaje     int    `json:"puntaje"`
}

// Evaluacion es el informe de selección de una solicitud (borrador o aprobada).
type Evaluacion struct {
	ID           ID
	SolicitudID  ID
	EvaluadorID  ID
	Notas        string
	Competencias []PuntajeCompetencia
	Evidencia    string
	Sintesis     string
	Fortalezas   string
	Brechas      string
	Ajuste       string
	Categoria    string
	Estado       string
	AprobadaPor  *ID
	AprobadaAt   *time.Time
	UpdatedAt    time.Time
}

// Estados de una evaluación (enum evaluacion_estado).
const (
	EvaluacionBorrador = "borrador"
	EvaluacionAprobada = "aprobada"
)

// Ajustes y categorías válidos (enums ajuste_tipo y categoria_tipo).
var (
	AjustesValidos    = []string{"ALTO", "MEDIO", "BAJO"}
	CategoriasValidas = []string{"Recomendado", "Recomendado con observaciones", "No recomendado"}
)

// ValidarBorrador revisa lo que se puede guardar en cualquier momento: las
// notas de competencia deben ser del catálogo y estar entre 1 y 5.
func (e Evaluacion) ValidarBorrador() ErroresDeValidacion {
	errores := ErroresDeValidacion{}
	vistas := map[string]bool{}
	for _, puntaje := range e.Competencias {
		if !EsCompetenciaValida(puntaje.Competencia) {
			errores["competencias"] = "Competencia fuera de la plantilla: " + puntaje.Competencia
			break
		}
		if vistas[puntaje.Competencia] {
			errores["competencias"] = "Competencia repetida: " + puntaje.Competencia
			break
		}
		vistas[puntaje.Competencia] = true
		if puntaje.Puntaje < 1 || puntaje.Puntaje > 5 {
			errores["competencias"] = "Cada puntaje debe estar entre 1 y 5."
			break
		}
	}
	if e.Ajuste != "" && !contiene(AjustesValidos, e.Ajuste) {
		errores["ajuste"] = "Debe ser ALTO, MEDIO o BAJO."
	}
	if len(errores) == 0 {
		return nil
	}
	return errores
}

// ValidarParaAprobar exige el informe completo antes de aprobar (RF-SEG-04):
// las 5 competencias, síntesis, fortalezas, brechas, ajuste y categoría.
func (e Evaluacion) ValidarParaAprobar(categoria string) ErroresDeValidacion {
	errores := e.ValidarBorrador()
	if errores == nil {
		errores = ErroresDeValidacion{}
	}
	if len(e.Competencias) != len(CompetenciasCanonicas) {
		errores["competencias"] = "Faltan puntajes de competencias."
	}
	if strings.TrimSpace(e.Sintesis) == "" {
		errores["sintesis"] = "La síntesis es obligatoria."
	}
	if strings.TrimSpace(e.Fortalezas) == "" {
		errores["fortalezas"] = "Las fortalezas son obligatorias."
	}
	if strings.TrimSpace(e.Brechas) == "" {
		errores["brechas"] = "Las brechas son obligatorias."
	}
	if e.Ajuste == "" {
		errores["ajuste"] = "El ajuste al cargo es obligatorio."
	}
	if !contiene(CategoriasValidas, categoria) {
		errores["categoria"] = "Selecciona la categoría final."
	}
	if len(errores) == 0 {
		return nil
	}
	return errores
}

// Evento es una fila de la auditoría inmutable.
type Evento struct {
	ID          int64
	ActorID     *ID
	ActorNombre string
	Entidad     string
	EntidadID   *ID
	Accion      string
	SolicitudID *ID
	FromEstado  string
	ToEstado    string
	CreatedAt   time.Time
}

// FiltroEventos acota la auditoría.
type FiltroEventos struct {
	SolicitudID *ID
	Page        int
	PerPage     int
}

// Paginacion normaliza la paginación pedida.
func (f FiltroEventos) Paginacion() (page, perPage, offset int) {
	return normalizarPaginacion(f.Page, f.PerPage)
}

// Notificacion es un aviso persistente para un único destinatario.
type Notificacion struct {
	ID          ID
	UsuarioID   ID
	Tipo        string
	Texto       string
	SolicitudID *ID
	LeidaAt     *time.Time
	CreatedAt   time.Time
}

// Evaluador es una opción del catálogo de asignación.
type Evaluador struct {
	ID     ID     `json:"id"`
	Nombre string `json:"nombre"`
}

// TriajeRepositorio decide postulaciones públicas de forma transaccional.
type TriajeRepositorio interface {
	// Aceptar crea (o devuelve, si ya existía) la solicitud vinculada.
	Aceptar(ctx context.Context, postulacionID, actor ID) (Solicitud, error)
	Rechazar(ctx context.Context, postulacionID ID, motivo string, actor ID) error
}

// SolicitudRepositorio lee y escribe solicitudes con auditoría.
type SolicitudRepositorio interface {
	PorID(ctx context.Context, id ID) (Solicitud, error)
	// Crear guarda candidato, solicitud, documentos y evento en una
	// transacción. Los archivos ya deben estar en Storage.
	Crear(ctx context.Context, nueva NuevaSolicitud, documentos []Documento, actor ID) (Solicitud, error)
	// Actualizar aplica los cambios si la versión coincide; si no, ErrConflicto.
	Actualizar(ctx context.Context, id ID, cambios CambiosSolicitud, version int, actor ID) (Solicitud, error)
	// Eliminar es borrado lógico (deleted_at) con motivo auditado.
	Eliminar(ctx context.Context, id ID, motivo string, actor ID) error
	Transicionar(ctx context.Context, id ID, destino EstadoFlujo, motivo string, actor ID) (Solicitud, error)
	Evaluadores(ctx context.Context) ([]Evaluador, error)
}

// EvaluacionRepositorio persiste el informe de selección.
type EvaluacionRepositorio interface {
	// Obtener devuelve ErrNoEncontrado si aún no hay borrador.
	Obtener(ctx context.Context, solicitudID ID) (Evaluacion, error)
	Guardar(ctx context.Context, borrador Evaluacion, actor ID) (Evaluacion, error)
	// Aprobar fija categoría y ajuste y mueve la solicitud a Informe_Enviado.
	Aprobar(ctx context.Context, solicitudID ID, categoria, ajuste string, actor ID) (Solicitud, error)
}

// DocumentoRepositorio guarda la metadata de los archivos privados.
type DocumentoRepositorio interface {
	Registrar(ctx context.Context, documento Documento) (Documento, error)
	PorID(ctx context.Context, id ID) (Documento, error)
	DeSolicitud(ctx context.Context, solicitudID ID) ([]Documento, error)
}

// Almacenamiento guarda los bytes en buckets privados (Supabase Storage).
type Almacenamiento interface {
	Subir(ctx context.Context, bucket, ruta, mime string, contenido []byte) error
	Descargar(ctx context.Context, bucket, ruta string) ([]byte, error)
	Eliminar(ctx context.Context, bucket, ruta string) error
}

// EventoRepositorio lee la auditoría.
type EventoRepositorio interface {
	Listar(ctx context.Context, filtro FiltroEventos) ([]Evento, int, error)
}

// NotificacionRepositorio lee y marca las notificaciones de un usuario.
type NotificacionRepositorio interface {
	Listar(ctx context.Context, usuarioID ID) ([]Notificacion, error)
	// MarcarLeida devuelve ErrNoEncontrado si la notificación no es del usuario.
	MarcarLeida(ctx context.Context, id, usuarioID ID) (Notificacion, error)
	MarcarTodas(ctx context.Context, usuarioID ID) error
}
