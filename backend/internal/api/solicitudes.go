package api

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"path/filepath"
	"strings"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// aceptarPostulacion responde POST /api/postulaciones/{id}/aceptar
// (REQ-API-09). Es idempotente: aceptar dos veces devuelve la misma solicitud.
func (h *handler) aceptarPostulacion(w http.ResponseWriter, r *http.Request) {
	usuario, ok := usuarioConPermiso(w, r, domain.PermisoPostulacionAceptar)
	if !ok {
		return
	}
	id, ok := idDeRuta(w, r, "id")
	if !ok {
		return
	}
	if h.triaje == nil {
		noConfigurado(w, "El triaje")
		return
	}
	solicitud, err := h.triaje.Aceptar(r.Context(), id, usuario.ID)
	if err != nil {
		h.responderError(w, r, err, "No se pudo aceptar la postulación.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": vistaDeSolicitud(solicitud)})
}

// rechazarPostulacion responde POST /api/postulaciones/{id}/rechazar
// (REQ-API-10) con un motivo de la lista cerrada.
func (h *handler) rechazarPostulacion(w http.ResponseWriter, r *http.Request) {
	usuario, ok := usuarioConPermiso(w, r, domain.PermisoPostulacionRechazar)
	if !ok {
		return
	}
	id, ok := idDeRuta(w, r, "id")
	if !ok {
		return
	}
	var cuerpo struct {
		Motivo string `json:"motivo"`
	}
	if !leerJSON(w, r, &cuerpo) {
		return
	}
	if !domain.EsMotivoRechazoValido(cuerpo.Motivo) {
		h.responderError(w, r, domain.ErroresDeValidacion{"motivo": "Selecciona un motivo de la lista."}, "")
		return
	}
	if h.triaje == nil {
		noConfigurado(w, "El triaje")
		return
	}
	if err := h.triaje.Rechazar(r.Context(), id, strings.TrimSpace(cuerpo.Motivo), usuario.ID); err != nil {
		h.responderError(w, r, err, "No se pudo rechazar la postulación.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": map[string]string{"id": id.String(), "estado": string(domain.PostulacionRechazada)}})
}

// solicitudAutorizada carga la solicitud y comprueba que el usuario pueda
// verla. Responde 404 también cuando no puede verla, para no revelar que
// existe.
func (h *handler) solicitudAutorizada(w http.ResponseWriter, r *http.Request) (domain.Solicitud, domain.Usuario, bool) {
	usuario, ok := usuarioConPermiso(w, r)
	if !ok {
		return domain.Solicitud{}, domain.Usuario{}, false
	}
	id, ok := idDeRuta(w, r, "id")
	if !ok {
		return domain.Solicitud{}, domain.Usuario{}, false
	}
	if h.solicitudes == nil {
		noConfigurado(w, "La bandeja")
		return domain.Solicitud{}, domain.Usuario{}, false
	}
	solicitud, err := h.solicitudes.PorID(r.Context(), id)
	if err == nil && !domain.PuedeVerSolicitud(usuario, solicitud) {
		err = domain.ErrNoEncontrado
	}
	if err != nil {
		h.responderError(w, r, err, "No se pudo obtener la solicitud.")
		return domain.Solicitud{}, domain.Usuario{}, false
	}
	return solicitud, usuario, true
}

// vistaDocumento es la metadata pública de un documento: sin bucket ni ruta.
type vistaDocumento struct {
	ID        string `json:"id"`
	Tipo      string `json:"tipo"`
	Nombre    string `json:"nombre"`
	Mime      string `json:"mime"`
	Bytes     int64  `json:"bytes"`
	CreatedAt string `json:"created_at"`
}

func vistasDocumentos(documentos []domain.Documento) []vistaDocumento {
	vistas := make([]vistaDocumento, 0, len(documentos))
	for _, documento := range documentos {
		vistas = append(vistas, vistaDocumento{
			ID:        documento.ID.String(),
			Tipo:      string(documento.Tipo),
			Nombre:    documento.NombreOriginal,
			Mime:      documento.Mime,
			Bytes:     documento.Bytes,
			CreatedAt: documento.CreatedAt.UTC().Format(time.RFC3339),
		})
	}
	return vistas
}

// obtenerSolicitud responde GET /api/solicitudes/{id} (REQ-API-13).
func (h *handler) obtenerSolicitud(w http.ResponseWriter, r *http.Request) {
	solicitud, _, ok := h.solicitudAutorizada(w, r)
	if !ok {
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": vistaDeSolicitud(solicitud)})
}

// crearSolicitud responde POST /api/solicitudes (REQ-API-12): multipart con
// los 12 campos, CV y descriptor. Sube los archivos al bucket privado y luego
// guarda todo en una transacción; si algo falla, borra lo subido.
func (h *handler) crearSolicitud(w http.ResponseWriter, r *http.Request) {
	usuario, ok := usuarioConPermiso(w, r, domain.PermisoSolicitudCrear)
	if !ok {
		return
	}
	if h.solicitudes == nil || h.almacen == nil {
		noConfigurado(w, "La creación de solicitudes")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 2*domain.TamanoMaximoCV+(1<<20))
	if err := r.ParseMultipartForm(2 << 20); err != nil {
		writeJSON(w, http.StatusBadRequest, errorBody("SOLICITUD_INVALIDA", "No se pudo leer el formulario."))
		return
	}
	defer func() { _ = r.MultipartForm.RemoveAll() }()

	nueva := domain.NuevaSolicitud{
		Reclutador:      r.FormValue("reclutador"),
		NombreCandidato: r.FormValue("nombre"),
		Origen:          r.FormValue("origen"),
		Familia:         r.FormValue("familia"),
		Cargo:           r.FormValue("cargo"),
		Ubicacion:       r.FormValue("ubicacion"),
		CECO:            r.FormValue("ceco"),
		Aspectos:        r.FormValue("aspectos"),
		Referido:        parseBooleano(r.FormValue("referido")),
	}
	if crudo := strings.TrimSpace(r.FormValue("requiere_referencias")); crudo != "" {
		valor := parseBooleano(crudo)
		nueva.RequiereReferencias = &valor
	}
	nueva = nueva.Normalizar()

	errores := nueva.Validar()
	if errores == nil {
		errores = domain.ErroresDeValidacion{}
	}
	cv, errCV := leerArchivo(r, "cv", domain.ValidarCV)
	if errCV != nil {
		errores["cv"] = errCV.Error()
	}
	descriptor, errDescriptor := leerArchivo(r, "descriptor", domain.ValidarDescriptor)
	if errDescriptor != nil {
		errores["descriptor"] = errDescriptor.Error()
	}
	if len(errores) > 0 {
		h.responderError(w, r, errores, "")
		return
	}
	nueva.CV, nueva.Descriptor = cv, descriptor

	carpeta := "solicitudes/" + domain.NewID().String()
	documentos := []domain.Documento{
		h.documentoNuevo(domain.DocumentoTipoCV, h.config.Buckets.CV, carpeta, cv, usuario.ID),
		h.documentoNuevo(domain.DocumentoTipoDescriptor, h.config.Buckets.Descriptores, carpeta, descriptor, usuario.ID),
	}
	contenidos := [][]byte{cv.Contenido, descriptor.Contenido}
	subidos, err := h.subirTodos(r.Context(), documentos, contenidos)
	if err != nil {
		h.logger.Error("no se pudieron subir los documentos", "error", err, "request_id", RequestIDFromContext(r.Context()))
		writeJSON(w, http.StatusBadGateway, errorBody("ALMACENAMIENTO", "No se pudieron guardar los documentos. Intenta de nuevo."))
		return
	}

	creada, err := h.solicitudes.Crear(r.Context(), nueva, documentos, usuario.ID)
	if err != nil {
		h.revertirSubidas(subidos)
		h.responderError(w, r, err, "No se pudo crear la solicitud.")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"data": vistaDeSolicitud(creada)})
}

func (h *handler) documentoNuevo(tipo domain.TipoDocumento, bucket, carpeta string, archivo domain.ArchivoSubido, actor domain.ID) domain.Documento {
	return domain.Documento{
		ID:             domain.NewID(),
		Tipo:           tipo,
		Bucket:         bucket,
		StoragePath:    fmt.Sprintf("%s/%s-%s%s", carpeta, tipo, domain.NewID(), strings.ToLower(filepath.Ext(archivo.Nombre))),
		NombreOriginal: archivo.Nombre,
		Mime:           archivo.Mime,
		Bytes:          int64(len(archivo.Contenido)),
		SubidoPor:      &actor,
	}
}

// subirTodos sube los documentos en orden; si uno falla, borra los anteriores.
func (h *handler) subirTodos(ctx context.Context, documentos []domain.Documento, contenidos [][]byte) ([]domain.Documento, error) {
	subidos := make([]domain.Documento, 0, len(documentos))
	for i, documento := range documentos {
		if err := h.almacen.Subir(ctx, documento.Bucket, documento.StoragePath, documento.Mime, contenidos[i]); err != nil {
			h.revertirSubidas(subidos)
			return nil, err
		}
		subidos = append(subidos, documento)
	}
	return subidos, nil
}

// revertirSubidas borra archivos huérfanos de una operación fallida
// (REQ-STO-06). Usa un contexto propio: la petición puede estar cancelada.
func (h *handler) revertirSubidas(documentos []domain.Documento) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	for _, documento := range documentos {
		if err := h.almacen.Eliminar(ctx, documento.Bucket, documento.StoragePath); err != nil {
			h.logger.Error("no se pudo borrar un archivo huérfano", "error", err, "documento", documento.ID.String())
		}
	}
}

// leerArchivo exige el archivo del campo y lo valida.
func leerArchivo(r *http.Request, campo string, validar func(nombre, mime string, contenido []byte) error) (domain.ArchivoSubido, error) {
	archivo, cabecera, err := r.FormFile(campo)
	if err != nil {
		return domain.ArchivoSubido{}, errors.New("el archivo es obligatorio")
	}
	defer func() { _ = archivo.Close() }()
	contenido, err := io.ReadAll(io.LimitReader(archivo, domain.TamanoMaximoCV+1))
	if err != nil {
		return domain.ArchivoSubido{}, errors.New("no se pudo leer el archivo")
	}
	if err := validar(cabecera.Filename, cabecera.Header.Get("Content-Type"), contenido); err != nil {
		return domain.ArchivoSubido{}, err
	}
	nombre := filepath.Base(cabecera.Filename)
	return domain.ArchivoSubido{Nombre: nombre, Mime: domain.MimeDe(nombre), Contenido: contenido}, nil
}

// cambiosRequest es el cuerpo de PATCH /api/solicitudes/{id}.
type cambiosRequest struct {
	Version             int     `json:"version"`
	Reclutador          *string `json:"reclutador,omitempty"`
	Familia             *string `json:"familia,omitempty"`
	Cargo               *string `json:"cargo,omitempty"`
	Ubicacion           *string `json:"ubicacion,omitempty"`
	Unidad              *string `json:"unidad,omitempty"`
	CECO                *string `json:"ceco,omitempty"`
	RequiereReferencias *bool   `json:"requiere_referencias,omitempty"`
	Referido            *bool   `json:"referido,omitempty"`
	Aspectos            *string `json:"aspectos,omitempty"`
	FechaEntrevista     *string `json:"fecha_entrevista,omitempty"`
	EvaluadorID         *string `json:"evaluador_id,omitempty"`
}

// actualizarSolicitud responde PATCH /api/solicitudes/{id} (REQ-API-14) con
// control de versión: si otra persona guardó antes, responde 409.
func (h *handler) actualizarSolicitud(w http.ResponseWriter, r *http.Request) {
	solicitud, usuario, ok := h.solicitudAutorizada(w, r)
	if !ok {
		return
	}
	if !domain.PuedeEditarSolicitud(usuario, solicitud) {
		h.responderError(w, r, domain.ErrNoAutorizado, "")
		return
	}
	var cuerpo cambiosRequest
	if !leerJSON(w, r, &cuerpo) {
		return
	}
	if cuerpo.Version < 1 {
		h.responderError(w, r, domain.ErroresDeValidacion{"version": "Falta la versión leída."}, "")
		return
	}

	cambios := domain.CambiosSolicitud{
		Reclutador: cuerpo.Reclutador, Familia: cuerpo.Familia, Cargo: cuerpo.Cargo,
		Ubicacion: cuerpo.Ubicacion, Unidad: cuerpo.Unidad, CECO: cuerpo.CECO,
		RequiereReferencias: cuerpo.RequiereReferencias, Referido: cuerpo.Referido,
		Aspectos: cuerpo.Aspectos, FechaEntrevista: cuerpo.FechaEntrevista,
	}
	if cuerpo.EvaluadorID != nil {
		if !domain.Puede(usuario.Rol, domain.PermisoSolicitudAsignar) {
			h.responderError(w, r, domain.ErrNoAutorizado, "")
			return
		}
		evaluador, err := h.evaluadorValido(r.Context(), *cuerpo.EvaluadorID)
		if err != nil {
			h.responderError(w, r, err, "No se pudo validar el evaluador.")
			return
		}
		cambios.EvaluadorID = &evaluador
	}
	// El evaluador asignado solo agenda la entrevista; el resto de los datos
	// de la solicitud es del analista.
	if usuario.Rol == domain.RolEvaluador {
		soloFecha := domain.CambiosSolicitud{FechaEntrevista: cambios.FechaEntrevista}
		if cambios != soloFecha {
			h.responderError(w, r, domain.ErrNoAutorizado, "")
			return
		}
	}
	if cambios.Vacio() {
		h.responderError(w, r, domain.ErroresDeValidacion{"cambios": "No hay campos para actualizar."}, "")
		return
	}
	if errores := cambios.Validar(solicitud); errores != nil {
		h.responderError(w, r, errores, "")
		return
	}

	actualizada, err := h.solicitudes.Actualizar(r.Context(), solicitud.ID, cambios, cuerpo.Version, usuario.ID)
	if err != nil {
		h.responderError(w, r, err, "No se pudo actualizar la solicitud.")
		return
	}

	// Agendar la entrevista mueve la tarjeta a Entrevista_Agendada (RF-SEG-01).
	if cambios.FechaEntrevista != nil && *cambios.FechaEntrevista != "" &&
		actualizada.Estado == domain.FlujoEvaluacionRecibida &&
		domain.ValidarTransicion(usuario.Rol, actualizada.Estado, domain.FlujoEntrevistaAgendada) == nil {
		movida, err := h.solicitudes.Transicionar(r.Context(), solicitud.ID, domain.FlujoEntrevistaAgendada, "entrevista agendada", usuario.ID)
		if err != nil {
			h.responderError(w, r, err, "La fecha se guardó, pero no se pudo mover la solicitud a Entrevista Agendada.")
			return
		}
		actualizada = movida
	}

	writeJSON(w, http.StatusOK, map[string]any{"data": vistaDeSolicitud(actualizada)})
}

func (h *handler) evaluadorValido(ctx context.Context, crudo string) (domain.ID, error) {
	id, err := domain.ParseID(crudo)
	if err != nil {
		return domain.ID{}, domain.ErroresDeValidacion{"evaluador_id": "Debe ser un UUID."}
	}
	evaluadores, err := h.solicitudes.Evaluadores(ctx)
	if err != nil {
		return domain.ID{}, err
	}
	for _, evaluador := range evaluadores {
		if evaluador.ID == id {
			return id, nil
		}
	}
	return domain.ID{}, domain.ErroresDeValidacion{"evaluador_id": "No es un evaluador activo."}
}

// eliminarSolicitud responde DELETE /api/solicitudes/{id} (REQ-API-15):
// borrado lógico con motivo, solo para analista dueño y admin.
func (h *handler) eliminarSolicitud(w http.ResponseWriter, r *http.Request) {
	solicitud, usuario, ok := h.solicitudAutorizada(w, r)
	if !ok {
		return
	}
	if usuario.Rol != domain.RolAdmin && usuario.Rol != domain.RolAnalista || !domain.PuedeEditarSolicitud(usuario, solicitud) {
		h.responderError(w, r, domain.ErrNoAutorizado, "")
		return
	}
	var cuerpo struct {
		Motivo string `json:"motivo"`
	}
	if !leerJSON(w, r, &cuerpo) {
		return
	}
	if len(strings.TrimSpace(cuerpo.Motivo)) < 3 {
		h.responderError(w, r, domain.ErroresDeValidacion{"motivo": "Indica el motivo del borrado."}, "")
		return
	}
	if err := h.solicitudes.Eliminar(r.Context(), solicitud.ID, strings.TrimSpace(cuerpo.Motivo), usuario.ID); err != nil {
		h.responderError(w, r, err, "No se pudo eliminar la solicitud.")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// transicionarSolicitud responde POST /api/solicitudes/{id}/transicion
// (REQ-API-16). Valida la matriz por rol antes de tocar la base.
func (h *handler) transicionarSolicitud(w http.ResponseWriter, r *http.Request) {
	solicitud, usuario, ok := h.solicitudAutorizada(w, r)
	if !ok {
		return
	}
	var cuerpo struct {
		Destino string `json:"destino"`
		Motivo  string `json:"motivo"`
		Version int    `json:"version"`
	}
	if !leerJSON(w, r, &cuerpo) {
		return
	}
	destino, err := domain.ParseEstadoFlujo(cuerpo.Destino)
	if err != nil {
		h.responderError(w, r, domain.ErroresDeValidacion{"destino": "Estado desconocido."}, "")
		return
	}
	if !domain.PuedeEditarSolicitud(usuario, solicitud) {
		h.responderError(w, r, domain.ErrNoAutorizado, "")
		return
	}
	if cuerpo.Version > 0 && cuerpo.Version != solicitud.Version {
		h.responderError(w, r, domain.ErrConflicto, "")
		return
	}
	if err := domain.ValidarTransicion(usuario.Rol, solicitud.Estado, destino); err != nil {
		h.responderError(w, r, err, "")
		return
	}
	movida, err := h.solicitudes.Transicionar(r.Context(), solicitud.ID, destino, strings.TrimSpace(cuerpo.Motivo), usuario.ID)
	if err != nil {
		h.responderError(w, r, err, "No se pudo cambiar el estado.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": vistaDeSolicitud(movida)})
}
