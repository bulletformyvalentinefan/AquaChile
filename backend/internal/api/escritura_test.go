package api

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/textproto"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/auth"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/storage"
)

// flujoFalso implementa en memoria los repositorios de escritura, con las
// mismas reglas de versión y estado que la base, para probar el contrato HTTP.
type flujoFalso struct {
	mu             sync.Mutex
	solicitudes    map[domain.ID]domain.Solicitud
	evaluaciones   map[domain.ID]domain.Evaluacion
	documentos     map[domain.ID]domain.Documento
	notificaciones []domain.Notificacion
	evaluadores    []domain.Evaluador
	aceptadas      map[domain.ID]domain.ID
	rechazadas     map[domain.ID]string
	eventos        []string
	fallarCrear    bool
}

func nuevoFlujoFalso() *flujoFalso {
	return &flujoFalso{
		solicitudes:  map[domain.ID]domain.Solicitud{},
		evaluaciones: map[domain.ID]domain.Evaluacion{},
		documentos:   map[domain.ID]domain.Documento{},
		aceptadas:    map[domain.ID]domain.ID{},
		rechazadas:   map[domain.ID]string{},
	}
}

func (f *flujoFalso) agregar(s domain.Solicitud) domain.Solicitud {
	f.mu.Lock()
	defer f.mu.Unlock()
	if s.ID.IsNil() {
		s.ID = domain.NewID()
	}
	if s.Version == 0 {
		s.Version = 1
	}
	if s.Estado == "" {
		s.Estado = domain.FlujoEvaluacionRecibida
	}
	f.solicitudes[s.ID] = s
	return s
}

func (f *flujoFalso) Aceptar(_ context.Context, postulacionID, actor domain.ID) (domain.Solicitud, error) {
	f.mu.Lock()
	id, ya := f.aceptadas[postulacionID]
	f.mu.Unlock()
	if ya {
		return f.solicitudes[id], nil
	}
	creada := f.agregar(domain.Solicitud{AnalistaID: &actor, Nombre: "Persona Ficticia", PostulacionID: &postulacionID})
	f.mu.Lock()
	f.aceptadas[postulacionID] = creada.ID
	f.mu.Unlock()
	return creada, nil
}

func (f *flujoFalso) Rechazar(_ context.Context, postulacionID domain.ID, motivo string, _ domain.ID) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.rechazadas[postulacionID] = motivo
	return nil
}

func (f *flujoFalso) PorID(_ context.Context, id domain.ID) (domain.Solicitud, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	s, ok := f.solicitudes[id]
	if !ok {
		return domain.Solicitud{}, domain.ErrNoEncontrado
	}
	return s, nil
}

func (f *flujoFalso) Crear(_ context.Context, nueva domain.NuevaSolicitud, documentos []domain.Documento, actor domain.ID) (domain.Solicitud, error) {
	if f.fallarCrear {
		return domain.Solicitud{}, errors.New("base caída")
	}
	creada := f.agregar(domain.Solicitud{AnalistaID: &actor, Nombre: nueva.NombreCandidato, Cargo: nueva.Cargo, Origen: nueva.Origen})
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, documento := range documentos {
		documento.SolicitudID = &creada.ID
		f.documentos[documento.ID] = documento
	}
	f.eventos = append(f.eventos, "crear")
	return creada, nil
}

func (f *flujoFalso) Actualizar(_ context.Context, id domain.ID, cambios domain.CambiosSolicitud, version int, _ domain.ID) (domain.Solicitud, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	s, ok := f.solicitudes[id]
	if !ok {
		return domain.Solicitud{}, domain.ErrNoEncontrado
	}
	if s.Version != version {
		return domain.Solicitud{}, domain.ErrConflicto
	}
	if cambios.Cargo != nil {
		s.Cargo = *cambios.Cargo
	}
	if cambios.FechaEntrevista != nil {
		fecha, _ := time.Parse(time.RFC3339, *cambios.FechaEntrevista)
		s.FechaEntrevista = &fecha
	}
	if cambios.EvaluadorID != nil {
		s.EvaluadorID = cambios.EvaluadorID
		f.notificaciones = append(f.notificaciones, domain.Notificacion{ID: domain.NewID(), UsuarioID: *cambios.EvaluadorID, Texto: "asignada"})
	}
	s.Version++
	f.solicitudes[id] = s
	f.eventos = append(f.eventos, "editar")
	return s, nil
}

func (f *flujoFalso) Eliminar(_ context.Context, id domain.ID, _ string, _ domain.ID) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.solicitudes, id)
	f.eventos = append(f.eventos, "eliminar")
	return nil
}

func (f *flujoFalso) Transicionar(_ context.Context, id domain.ID, destino domain.EstadoFlujo, _ string, _ domain.ID) (domain.Solicitud, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	s := f.solicitudes[id]
	s.Estado = destino
	s.Version++
	f.solicitudes[id] = s
	f.eventos = append(f.eventos, "transicion")
	return s, nil
}

func (f *flujoFalso) Evaluadores(context.Context) ([]domain.Evaluador, error) {
	return f.evaluadores, nil
}

func (f *flujoFalso) Obtener(_ context.Context, solicitudID domain.ID) (domain.Evaluacion, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	e, ok := f.evaluaciones[solicitudID]
	if !ok {
		return domain.Evaluacion{}, domain.ErrNoEncontrado
	}
	return e, nil
}

func (f *flujoFalso) Guardar(_ context.Context, borrador domain.Evaluacion, actor domain.ID) (domain.Evaluacion, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	borrador.EvaluadorID = actor
	borrador.Estado = domain.EvaluacionBorrador
	borrador.UpdatedAt = time.Now()
	f.evaluaciones[borrador.SolicitudID] = borrador
	return borrador, nil
}

func (f *flujoFalso) Aprobar(_ context.Context, solicitudID domain.ID, categoria, ajuste string, _ domain.ID) (domain.Solicitud, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	s := f.solicitudes[solicitudID]
	s.Estado, s.Categoria, s.Ajuste = domain.FlujoInformeEnviado, categoria, ajuste
	f.solicitudes[solicitudID] = s
	e := f.evaluaciones[solicitudID]
	e.Estado = domain.EvaluacionAprobada
	f.evaluaciones[solicitudID] = e
	return s, nil
}

func (f *flujoFalso) Registrar(_ context.Context, d domain.Documento) (domain.Documento, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.documentos[d.ID] = d
	return d, nil
}

func (f *flujoFalso) DeSolicitud(_ context.Context, solicitudID domain.ID) ([]domain.Documento, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	lista := []domain.Documento{}
	for _, d := range f.documentos {
		if d.SolicitudID != nil && *d.SolicitudID == solicitudID {
			lista = append(lista, d)
		}
	}
	return lista, nil
}

// documentosFalsos adapta PorID de documentos, que choca de nombre con el de
// solicitudes en el mismo tipo.
type documentosFalsos struct{ *flujoFalso }

func (d documentosFalsos) PorID(_ context.Context, id domain.ID) (domain.Documento, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	documento, ok := d.documentos[id]
	if !ok {
		return domain.Documento{}, domain.ErrNoEncontrado
	}
	return documento, nil
}

func (f *flujoFalso) Listar(_ context.Context, usuarioID domain.ID) ([]domain.Notificacion, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	propias := []domain.Notificacion{}
	for _, n := range f.notificaciones {
		if n.UsuarioID == usuarioID {
			propias = append(propias, n)
		}
	}
	return propias, nil
}

func (f *flujoFalso) MarcarLeida(_ context.Context, id, usuarioID domain.ID) (domain.Notificacion, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for i, n := range f.notificaciones {
		if n.ID == id && n.UsuarioID == usuarioID {
			ahora := time.Now()
			f.notificaciones[i].LeidaAt = &ahora
			return f.notificaciones[i], nil
		}
	}
	return domain.Notificacion{}, domain.ErrNoEncontrado
}

func (f *flujoFalso) MarcarTodas(context.Context, domain.ID) error { return nil }

func usuarioDe(rol domain.Rol) domain.Usuario {
	return domain.Usuario{ID: domain.NewID(), Email: string(rol) + "@aquademo.cl", Nombre: "Demo " + string(rol), Rol: rol, Activo: true}
}

// entorno reúne un router con sesión del usuario indicado y sus dobles.
type entorno struct {
	router  http.Handler
	flujo   *flujoFalso
	almacen *storage.Memoria
}

func nuevoEntorno(usuario domain.Usuario, flujo *flujoFalso) entorno {
	if flujo == nil {
		flujo = nuevoFlujoFalso()
	}
	almacen := storage.NuevaMemoria()
	cfg := testConfig()
	cfg.Buckets.CV, cfg.Buckets.Descriptores = "cv", "descriptores"
	router := NewRouter(Options{
		Config:         cfg,
		Verificador:    verificadorStub{identidad: auth.Identidad{UsuarioID: usuario.ID, Email: usuario.Email}},
		Usuarios:       usuariosStub{usuario: usuario},
		Triaje:         flujo,
		Solicitudes:    flujo,
		Evaluaciones:   flujo,
		Documentos:     documentosFalsos{flujo},
		Notificaciones: flujo,
		Almacenamiento: almacen,
	})
	return entorno{router: router, flujo: flujo, almacen: almacen}
}

func (e entorno) pedir(t *testing.T, metodo, ruta string, cuerpo any) *httptest.ResponseRecorder {
	t.Helper()
	var lector io.Reader
	if cuerpo != nil {
		datos, err := json.Marshal(cuerpo)
		if err != nil {
			t.Fatal(err)
		}
		lector = bytes.NewReader(datos)
	}
	req := httptest.NewRequest(metodo, ruta, lector)
	req.Header.Set("Authorization", "Bearer token")
	if cuerpo != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	rec := httptest.NewRecorder()
	e.router.ServeHTTP(rec, req)
	return rec
}

func estadoDe(t *testing.T, rec *httptest.ResponseRecorder) string {
	t.Helper()
	var cuerpo struct {
		Data struct {
			Estado  string `json:"estado"`
			Version int    `json:"version"`
		} `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &cuerpo); err != nil {
		t.Fatalf("respuesta no es JSON: %s", rec.Body.String())
	}
	return cuerpo.Data.Estado
}

func TestAceptarPostulacionEsIdempotente(t *testing.T) {
	analista := usuarioDe(domain.RolAnalista)
	e := nuevoEntorno(analista, nil)
	postulacion := domain.NewID()

	primera := e.pedir(t, http.MethodPost, "/api/postulaciones/"+postulacion.String()+"/aceptar", nil)
	segunda := e.pedir(t, http.MethodPost, "/api/postulaciones/"+postulacion.String()+"/aceptar", nil)
	if primera.Code != http.StatusOK || segunda.Code != http.StatusOK {
		t.Fatalf("status = %d y %d, se esperaba 200", primera.Code, segunda.Code)
	}
	if len(e.flujo.solicitudes) != 1 {
		t.Fatalf("doble aceptación creó %d solicitudes, se esperaba 1", len(e.flujo.solicitudes))
	}
}

func TestAceptarPostulacionExigeRolDeTriaje(t *testing.T) {
	for _, rol := range []domain.Rol{domain.RolJefatura, domain.RolEvaluador} {
		e := nuevoEntorno(usuarioDe(rol), nil)
		rec := e.pedir(t, http.MethodPost, "/api/postulaciones/"+domain.NewID().String()+"/aceptar", nil)
		if rec.Code != http.StatusForbidden {
			t.Errorf("%s: status = %d, se esperaba 403", rol, rec.Code)
		}
	}
}

func TestAceptarPostulacionRechazaIDNoUUID(t *testing.T) {
	e := nuevoEntorno(usuarioDe(domain.RolAnalista), nil)
	if rec := e.pedir(t, http.MethodPost, "/api/postulaciones/123/aceptar", nil); rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, se esperaba 400", rec.Code)
	}
}

func TestRechazarPostulacionExigeMotivoDeLaLista(t *testing.T) {
	e := nuevoEntorno(usuarioDe(domain.RolAnalista), nil)
	id := domain.NewID()
	if rec := e.pedir(t, http.MethodPost, "/api/postulaciones/"+id.String()+"/rechazar", map[string]string{"motivo": "inventado"}); rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("motivo libre: status = %d, se esperaba 422", rec.Code)
	}
	rec := e.pedir(t, http.MethodPost, "/api/postulaciones/"+id.String()+"/rechazar", map[string]string{"motivo": domain.MotivosRechazo[0]})
	if rec.Code != http.StatusOK || e.flujo.rechazadas[id] != domain.MotivosRechazo[0] {
		t.Fatalf("status = %d, motivo = %q", rec.Code, e.flujo.rechazadas[id])
	}
}

func TestTransicionAplicaLaMatrizPorRol(t *testing.T) {
	analista := usuarioDe(domain.RolAnalista)
	casos := []struct {
		nombre  string
		usuario domain.Usuario
		desde   domain.EstadoFlujo
		destino domain.EstadoFlujo
		codigo  int
	}{
		{"analista agenda", analista, domain.FlujoEvaluacionRecibida, domain.FlujoEntrevistaAgendada, http.StatusOK},
		{"analista no marca realizada", analista, domain.FlujoEntrevistaAgendada, domain.FlujoEntrevistaRealizada, http.StatusForbidden},
		{"no se salta pasos", analista, domain.FlujoEvaluacionRecibida, domain.FlujoEntrevistaRealizada, http.StatusConflict},
		{"el informe solo se envía aprobando", analista, domain.FlujoEntrevistaRealizada, domain.FlujoInformeEnviado, http.StatusConflict},
	}
	for _, caso := range casos {
		t.Run(caso.nombre, func(t *testing.T) {
			e := nuevoEntorno(caso.usuario, nil)
			s := e.flujo.agregar(domain.Solicitud{AnalistaID: &analista.ID, Estado: caso.desde})
			rec := e.pedir(t, http.MethodPost, "/api/solicitudes/"+s.ID.String()+"/transicion", map[string]any{"destino": caso.destino})
			if rec.Code != caso.codigo {
				t.Fatalf("status = %d (%s), se esperaba %d", rec.Code, rec.Body.String(), caso.codigo)
			}
		})
	}
}

func TestJefaturaNoMueveTarjetas(t *testing.T) {
	e := nuevoEntorno(usuarioDe(domain.RolJefatura), nil)
	s := e.flujo.agregar(domain.Solicitud{})
	rec := e.pedir(t, http.MethodPost, "/api/solicitudes/"+s.ID.String()+"/transicion", map[string]any{"destino": domain.FlujoEntrevistaAgendada})
	if rec.Code != http.StatusForbidden {
		t.Fatalf("status = %d, se esperaba 403", rec.Code)
	}
	if e.flujo.solicitudes[s.ID].Estado != domain.FlujoEvaluacionRecibida {
		t.Fatal("la solicitud no debía moverse")
	}
}

func TestSolicitudAjenaResponde404(t *testing.T) {
	otro := usuarioDe(domain.RolAnalista)
	e := nuevoEntorno(usuarioDe(domain.RolAnalista), nil)
	s := e.flujo.agregar(domain.Solicitud{AnalistaID: &otro.ID})
	for _, ruta := range []string{"", "/evaluacion", "/documentos"} {
		if rec := e.pedir(t, http.MethodGet, "/api/solicitudes/"+s.ID.String()+ruta, nil); rec.Code != http.StatusNotFound {
			t.Errorf("GET %s: status = %d, se esperaba 404", ruta, rec.Code)
		}
	}
}

func TestActualizarDetectaConflictoDeVersion(t *testing.T) {
	analista := usuarioDe(domain.RolAnalista)
	e := nuevoEntorno(analista, nil)
	s := e.flujo.agregar(domain.Solicitud{AnalistaID: &analista.ID, Version: 3})
	rec := e.pedir(t, http.MethodPatch, "/api/solicitudes/"+s.ID.String(), map[string]any{"version": 2, "cargo": "OPERARIO"})
	if rec.Code != http.StatusConflict {
		t.Fatalf("status = %d, se esperaba 409", rec.Code)
	}
	if code := codigoError(t, rec); code != "CONFLICTO" {
		t.Errorf("código = %q", code)
	}
	if rec := e.pedir(t, http.MethodPatch, "/api/solicitudes/"+s.ID.String(), map[string]any{"version": 3, "cargo": "OPERARIO"}); rec.Code != http.StatusOK {
		t.Fatalf("con la versión vigente: status = %d (%s)", rec.Code, rec.Body.String())
	}
}

func TestActualizarRechazaCamposDesconocidosYVacios(t *testing.T) {
	analista := usuarioDe(domain.RolAnalista)
	e := nuevoEntorno(analista, nil)
	s := e.flujo.agregar(domain.Solicitud{AnalistaID: &analista.ID})
	if rec := e.pedir(t, http.MethodPatch, "/api/solicitudes/"+s.ID.String(), map[string]any{"version": 1, "estado": "Informe_Enviado"}); rec.Code != http.StatusBadRequest {
		t.Errorf("el estado no se edita por PATCH: status = %d", rec.Code)
	}
	if rec := e.pedir(t, http.MethodPatch, "/api/solicitudes/"+s.ID.String(), map[string]any{"version": 1}); rec.Code != http.StatusUnprocessableEntity {
		t.Errorf("sin cambios: status = %d, se esperaba 422", rec.Code)
	}
}

func TestEvaluadorSoloAgendaYEsoMueveLaTarjeta(t *testing.T) {
	evaluador := usuarioDe(domain.RolEvaluador)
	e := nuevoEntorno(evaluador, nil)
	s := e.flujo.agregar(domain.Solicitud{EvaluadorID: &evaluador.ID})

	if rec := e.pedir(t, http.MethodPatch, "/api/solicitudes/"+s.ID.String(), map[string]any{"version": 1, "cargo": "OTRO"}); rec.Code != http.StatusForbidden {
		t.Fatalf("editar el cargo: status = %d, se esperaba 403", rec.Code)
	}
	rec := e.pedir(t, http.MethodPatch, "/api/solicitudes/"+s.ID.String(), map[string]any{"version": 1, "fecha_entrevista": "2026-10-20T15:00:00Z"})
	if rec.Code != http.StatusOK {
		t.Fatalf("agendar: status = %d (%s)", rec.Code, rec.Body.String())
	}
	if estado := estadoDe(t, rec); estado != string(domain.FlujoEntrevistaAgendada) {
		t.Fatalf("estado = %s, se esperaba Entrevista_Agendada", estado)
	}
}

func TestAsignarEvaluadorNotificaSoloAlDestinatario(t *testing.T) {
	analista := usuarioDe(domain.RolAnalista)
	evaluador := usuarioDe(domain.RolEvaluador)
	flujo := nuevoFlujoFalso()
	flujo.evaluadores = []domain.Evaluador{{ID: evaluador.ID, Nombre: evaluador.Nombre}}
	e := nuevoEntorno(analista, flujo)
	s := e.flujo.agregar(domain.Solicitud{AnalistaID: &analista.ID})

	if rec := e.pedir(t, http.MethodPatch, "/api/solicitudes/"+s.ID.String(), map[string]any{"version": 1, "evaluador_id": domain.NewID().String()}); rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("evaluador inexistente: status = %d, se esperaba 422", rec.Code)
	}
	if rec := e.pedir(t, http.MethodPatch, "/api/solicitudes/"+s.ID.String(), map[string]any{"version": 1, "evaluador_id": evaluador.ID.String()}); rec.Code != http.StatusOK {
		t.Fatalf("asignar: status = %d (%s)", rec.Code, rec.Body.String())
	}

	propias := nuevoEntorno(analista, flujo).pedir(t, http.MethodGet, "/api/notificaciones", nil)
	var cuerpo struct{ Data []vistaNotificacion }
	_ = json.Unmarshal(propias.Body.Bytes(), &cuerpo)
	if len(cuerpo.Data) != 0 {
		t.Fatalf("el analista vio %d notificaciones ajenas", len(cuerpo.Data))
	}
	delEvaluador := nuevoEntorno(evaluador, flujo).pedir(t, http.MethodGet, "/api/notificaciones", nil)
	_ = json.Unmarshal(delEvaluador.Body.Bytes(), &cuerpo)
	if len(cuerpo.Data) != 1 {
		t.Fatalf("el evaluador tiene %d notificaciones, se esperaba 1", len(cuerpo.Data))
	}

	ajena := nuevoEntorno(analista, flujo).pedir(t, http.MethodPost, "/api/notificaciones/"+cuerpo.Data[0].ID+"/leer", nil)
	if ajena.Code != http.StatusNotFound {
		t.Fatalf("marcar una notificación ajena: status = %d, se esperaba 404", ajena.Code)
	}
}

func TestEliminarEsBorradoLogicoConMotivo(t *testing.T) {
	analista := usuarioDe(domain.RolAnalista)
	e := nuevoEntorno(analista, nil)
	s := e.flujo.agregar(domain.Solicitud{AnalistaID: &analista.ID})
	if rec := e.pedir(t, http.MethodDelete, "/api/solicitudes/"+s.ID.String(), map[string]string{"motivo": ""}); rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("sin motivo: status = %d, se esperaba 422", rec.Code)
	}
	if rec := e.pedir(t, http.MethodDelete, "/api/solicitudes/"+s.ID.String(), map[string]string{"motivo": "duplicada"}); rec.Code != http.StatusNoContent {
		t.Fatalf("status = %d, se esperaba 204", rec.Code)
	}
}

// formularioSolicitud arma el multipart de POST /api/solicitudes.
func formularioSolicitud(t *testing.T, campos map[string]string, archivos map[string][]byte) *http.Request {
	t.Helper()
	var cuerpo bytes.Buffer
	escritor := multipart.NewWriter(&cuerpo)
	for clave, valor := range campos {
		_ = escritor.WriteField(clave, valor)
	}
	for campo, contenido := range archivos {
		cabecera := textproto.MIMEHeader{}
		cabecera.Set("Content-Disposition", `form-data; name="`+campo+`"; filename="`+campo+`.pdf"`)
		cabecera.Set("Content-Type", "application/pdf")
		parte, _ := escritor.CreatePart(cabecera)
		_, _ = parte.Write(contenido)
	}
	_ = escritor.Close()
	req := httptest.NewRequest(http.MethodPost, "/api/solicitudes", &cuerpo)
	req.Header.Set("Content-Type", escritor.FormDataContentType())
	req.Header.Set("Authorization", "Bearer token")
	return req
}

func camposSolicitud() map[string]string {
	return map[string]string{
		"reclutador": "Camila Muñoz", "nombre": "persona ficticia", "origen": "EXTERNO",
		"familia": "OPERATIVO", "cargo": "operario", "ubicacion": "PLANTA CALBUCO",
		"requiere_referencias": "false", "ceco": "40210", "referido": "false",
	}
}

func TestCrearSolicitudGuardaDocumentosYDatos(t *testing.T) {
	e := nuevoEntorno(usuarioDe(domain.RolAnalista), nil)
	rec := httptest.NewRecorder()
	e.router.ServeHTTP(rec, formularioSolicitud(t, camposSolicitud(), map[string][]byte{"cv": pdfBytes(), "descriptor": pdfBytes()}))
	if rec.Code != http.StatusCreated {
		t.Fatalf("status = %d (%s), se esperaba 201", rec.Code, rec.Body.String())
	}
	if e.almacen.Total() != 2 || len(e.flujo.documentos) != 2 {
		t.Fatalf("storage = %d objetos, documentos = %d; se esperaban 2 y 2", e.almacen.Total(), len(e.flujo.documentos))
	}
	for _, s := range e.flujo.solicitudes {
		if s.Nombre != "PERSONA FICTICIA" || s.Cargo != "OPERARIO" {
			t.Errorf("no se normalizaron los campos: %+v", s)
		}
	}
}

func TestCrearSolicitudValidaReglasYArchivos(t *testing.T) {
	e := nuevoEntorno(usuarioDe(domain.RolAnalista), nil)
	campos := camposSolicitud()
	campos["origen"], campos["referido"] = "INTERNO", "true"
	rec := httptest.NewRecorder()
	e.router.ServeHTTP(rec, formularioSolicitud(t, campos, map[string][]byte{"cv": pdfBytes()}))
	if rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("status = %d, se esperaba 422", rec.Code)
	}
	var cuerpo validacionResponse
	_ = json.Unmarshal(rec.Body.Bytes(), &cuerpo)
	if cuerpo.Campos["referido"] == "" || cuerpo.Campos["descriptor"] == "" {
		t.Fatalf("faltan errores por campo: %+v", cuerpo.Campos)
	}
	if e.almacen.Total() != 0 {
		t.Fatal("no se debía subir nada con el formulario inválido")
	}
}

func TestCrearSolicitudLimpiaArchivosSiFallaLaBase(t *testing.T) {
	flujo := nuevoFlujoFalso()
	flujo.fallarCrear = true
	e := nuevoEntorno(usuarioDe(domain.RolAnalista), flujo)
	rec := httptest.NewRecorder()
	e.router.ServeHTTP(rec, formularioSolicitud(t, camposSolicitud(), map[string][]byte{"cv": pdfBytes(), "descriptor": pdfBytes()}))
	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, se esperaba 500", rec.Code)
	}
	if e.almacen.Total() != 0 {
		t.Fatalf("quedaron %d archivos huérfanos", e.almacen.Total())
	}
}

func TestCrearSolicitudNoConfirmaSiFallaElAlmacenamiento(t *testing.T) {
	e := nuevoEntorno(usuarioDe(domain.RolAnalista), nil)
	e.almacen.FallarSubida = true
	rec := httptest.NewRecorder()
	e.router.ServeHTTP(rec, formularioSolicitud(t, camposSolicitud(), map[string][]byte{"cv": pdfBytes(), "descriptor": pdfBytes()}))
	if rec.Code != http.StatusBadGateway || len(e.flujo.solicitudes) != 0 {
		t.Fatalf("status = %d, solicitudes = %d; se esperaba 502 y ninguna", rec.Code, len(e.flujo.solicitudes))
	}
}

func TestCrearSolicitudExigePermiso(t *testing.T) {
	e := nuevoEntorno(usuarioDe(domain.RolEvaluador), nil)
	rec := httptest.NewRecorder()
	e.router.ServeHTTP(rec, formularioSolicitud(t, camposSolicitud(), nil))
	if rec.Code != http.StatusForbidden {
		t.Fatalf("status = %d, se esperaba 403", rec.Code)
	}
}

func evaluacionCompleta() map[string]any {
	competencias := []domain.PuntajeCompetencia{}
	for _, c := range domain.CompetenciasCanonicas {
		competencias = append(competencias, domain.PuntajeCompetencia{Competencia: c, Puntaje: 4})
	}
	return map[string]any{
		"notas": "Notas", "competencias": competencias, "evidencia": "Cita",
		"sintesis": "Síntesis", "fortalezas": "Fortalezas", "brechas": "Brechas", "ajuste": "ALTO",
	}
}

func TestEvaluacionBorradorYAprobacion(t *testing.T) {
	evaluador := usuarioDe(domain.RolEvaluador)
	e := nuevoEntorno(evaluador, nil)
	s := e.flujo.agregar(domain.Solicitud{EvaluadorID: &evaluador.ID, Estado: domain.FlujoEntrevistaAgendada})
	ruta := "/api/solicitudes/" + s.ID.String() + "/evaluacion"

	if rec := e.pedir(t, http.MethodGet, ruta, nil); rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"data":null`) {
		t.Fatalf("sin borrador: status = %d (%s)", rec.Code, rec.Body.String())
	}
	if rec := e.pedir(t, http.MethodPut, ruta, map[string]any{"competencias": []domain.PuntajeCompetencia{{Competencia: "Comunicación", Puntaje: 9}}}); rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("puntaje fuera de rango: status = %d, se esperaba 422", rec.Code)
	}
	if rec := e.pedir(t, http.MethodPut, ruta, map[string]any{"notas": "solo notas"}); rec.Code != http.StatusOK {
		t.Fatalf("borrador parcial: status = %d (%s)", rec.Code, rec.Body.String())
	}
	if rec := e.pedir(t, http.MethodPut, ruta, map[string]any{"notas": "x", "updated_at": "2000-01-01T00:00:00Z"}); rec.Code != http.StatusConflict {
		t.Fatalf("borrador desactualizado: status = %d, se esperaba 409", rec.Code)
	}

	aprobar := ruta + "/aprobar"
	if rec := e.pedir(t, http.MethodPost, aprobar, map[string]string{"categoria": "Recomendado"}); rec.Code != http.StatusConflict {
		t.Fatalf("sin entrevista realizada: status = %d, se esperaba 409", rec.Code)
	}
	s.Estado = domain.FlujoEntrevistaRealizada
	e.flujo.solicitudes[s.ID] = s
	if rec := e.pedir(t, http.MethodPost, aprobar, map[string]string{"categoria": "Recomendado"}); rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("informe incompleto: status = %d, se esperaba 422", rec.Code)
	}
	if rec := e.pedir(t, http.MethodPut, ruta, evaluacionCompleta()); rec.Code != http.StatusOK {
		t.Fatalf("borrador completo: status = %d (%s)", rec.Code, rec.Body.String())
	}
	rec := e.pedir(t, http.MethodPost, aprobar, map[string]string{"categoria": "Recomendado"})
	if rec.Code != http.StatusOK || estadoDe(t, rec) != string(domain.FlujoInformeEnviado) {
		t.Fatalf("aprobar: status = %d (%s)", rec.Code, rec.Body.String())
	}
	if rec := e.pedir(t, http.MethodPut, ruta, map[string]any{"notas": "tarde"}); rec.Code != http.StatusOK && rec.Code != http.StatusConflict {
		t.Fatalf("status inesperado tras aprobar: %d", rec.Code)
	}
	if rec := e.pedir(t, http.MethodPost, aprobar, map[string]string{"categoria": "Recomendado"}); rec.Code != http.StatusConflict {
		t.Fatalf("doble aprobación: status = %d, se esperaba 409", rec.Code)
	}
}

func TestEvaluadorNoAsignadoNoEvalua(t *testing.T) {
	asignado := usuarioDe(domain.RolEvaluador)
	e := nuevoEntorno(usuarioDe(domain.RolEvaluador), nil)
	s := e.flujo.agregar(domain.Solicitud{EvaluadorID: &asignado.ID})
	if rec := e.pedir(t, http.MethodPut, "/api/solicitudes/"+s.ID.String()+"/evaluacion", map[string]any{"notas": "x"}); rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, se esperaba 404 (no la ve)", rec.Code)
	}
}

func TestAnalistaNoApruebaNiGuardaEvaluacion(t *testing.T) {
	analista := usuarioDe(domain.RolAnalista)
	e := nuevoEntorno(analista, nil)
	s := e.flujo.agregar(domain.Solicitud{AnalistaID: &analista.ID, Estado: domain.FlujoEntrevistaRealizada})
	if rec := e.pedir(t, http.MethodPut, "/api/solicitudes/"+s.ID.String()+"/evaluacion", evaluacionCompleta()); rec.Code != http.StatusForbidden {
		t.Fatalf("guardar: status = %d, se esperaba 403", rec.Code)
	}
	if rec := e.pedir(t, http.MethodPost, "/api/solicitudes/"+s.ID.String()+"/evaluacion/aprobar", map[string]string{"categoria": "Recomendado"}); rec.Code != http.StatusForbidden {
		t.Fatalf("aprobar: status = %d, se esperaba 403", rec.Code)
	}
}

func TestDescargaDeDocumentoAutorizaCadaPeticion(t *testing.T) {
	analista := usuarioDe(domain.RolAnalista)
	flujo := nuevoFlujoFalso()
	propio := nuevoEntorno(analista, flujo)
	s := flujo.agregar(domain.Solicitud{AnalistaID: &analista.ID})
	documento := domain.Documento{ID: domain.NewID(), SolicitudID: &s.ID, Tipo: domain.DocumentoTipoCV,
		Bucket: "cv", StoragePath: "solicitudes/x/cv.pdf", NombreOriginal: "cv.pdf", Mime: "application/pdf"}
	flujo.documentos[documento.ID] = documento
	_ = propio.almacen.Subir(context.Background(), "cv", "solicitudes/x/cv.pdf", "application/pdf", pdfBytes())

	rec := propio.pedir(t, http.MethodGet, "/api/documentos/"+documento.ID.String()+"/download", nil)
	if rec.Code != http.StatusOK || !bytes.Equal(rec.Body.Bytes(), pdfBytes()) {
		t.Fatalf("dueño: status = %d", rec.Code)
	}
	if rec.Header().Get("Cache-Control") != "no-store" || !strings.Contains(rec.Header().Get("Content-Disposition"), "attachment") {
		t.Errorf("cabeceras de descarga inseguras: %v", rec.Header())
	}

	ajeno := nuevoEntorno(usuarioDe(domain.RolAnalista), flujo)
	if rec := ajeno.pedir(t, http.MethodGet, "/api/documentos/"+documento.ID.String()+"/download", nil); rec.Code != http.StatusNotFound {
		t.Fatalf("analista ajeno: status = %d, se esperaba 404", rec.Code)
	}
}

func TestCeldasSegurasNeutralizaFormulas(t *testing.T) {
	celdas := celdasSeguras("=HYPERLINK(\"x\")", "+1", "-2", "@SUM(A1)", "normal", "")
	esperado := []string{"'=HYPERLINK(\"x\")", "'+1", "'-2", "'@SUM(A1)", "normal", ""}
	for i := range esperado {
		if celdas[i] != esperado[i] {
			t.Errorf("celda %d = %q, se esperaba %q", i, celdas[i], esperado[i])
		}
	}
}

func TestExportarCSVEscapaYRespetaElPermiso(t *testing.T) {
	analista := usuarioDe(domain.RolAnalista)
	listado := &repoSolicitudesFalso{total: 1, solicitudes: []domain.Solicitud{{
		ID: domain.NewID(), Nombre: "=CMD()", Cargo: "Cargo; con separador", Estado: domain.FlujoEvaluacionRecibida,
	}}}
	router := NewRouter(Options{
		Config:             testConfig(),
		Verificador:        verificadorStub{identidad: auth.Identidad{UsuarioID: analista.ID}},
		Usuarios:           usuariosStub{usuario: analista},
		SolicitudesListado: listado,
	})
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionAutenticada(http.MethodGet, "/api/solicitudes/export.csv?estado=Evaluacion_Recibida"))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	cuerpo := rec.Body.String()
	if !strings.Contains(cuerpo, "'=CMD()") || !strings.Contains(cuerpo, `"Cargo; con separador"`) {
		t.Fatalf("CSV sin escapar: %s", cuerpo)
	}

	evaluador := usuarioDe(domain.RolEvaluador)
	router = NewRouter(Options{
		Config:             testConfig(),
		Verificador:        verificadorStub{identidad: auth.Identidad{UsuarioID: evaluador.ID}},
		Usuarios:           usuariosStub{usuario: evaluador},
		SolicitudesListado: listado,
	})
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, peticionAutenticada(http.MethodGet, "/api/solicitudes/export.csv"))
	if rec.Code != http.StatusForbidden {
		t.Fatalf("evaluador: status = %d, se esperaba 403", rec.Code)
	}
}
