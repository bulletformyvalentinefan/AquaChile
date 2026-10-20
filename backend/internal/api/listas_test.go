package api

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/auth"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// repoPostulacionesFalso devuelve vistas fijas para las pruebas del triaje.
type repoPostulacionesFalso struct {
	vistas []domain.VistaPostulacion
	total  int
	err    error
}

func (r *repoPostulacionesFalso) Listar(_ context.Context, _ domain.FiltroPostulacion) ([]domain.VistaPostulacion, int, error) {
	return r.vistas, r.total, r.err
}

// repoSolicitudesFalso devuelve solicitudes fijas y registra el usuario.
type repoSolicitudesFalso struct {
	solicitudes []domain.Solicitud
	total       int
	err         error
	usuario     domain.Usuario
}

func (r *repoSolicitudesFalso) Listar(_ context.Context, usuario domain.Usuario, _ domain.FiltroSolicitud) ([]domain.Solicitud, int, error) {
	r.usuario = usuario
	return r.solicitudes, r.total, r.err
}

// repoCatalogosFalso devuelve catálogos fijos.
type repoCatalogosFalso struct {
	err error
}

func (r *repoCatalogosFalso) Familias(context.Context) ([]string, error) {
	if r.err != nil {
		return nil, r.err
	}
	return []string{"OPERATIVO", "PROFESIONAL A"}, nil
}

func (r *repoCatalogosFalso) EstadosFlujo(context.Context) ([]domain.EstadoCatalogo, error) {
	if r.err != nil {
		return nil, r.err
	}
	return []domain.EstadoCatalogo{{Nombre: "Evaluacion_Recibida", Orden: 1}}, nil
}

func (r *repoCatalogosFalso) Ubicaciones(context.Context) ([]string, error) {
	if r.err != nil {
		return nil, r.err
	}
	return []string{"Planta"}, nil
}

func (r *repoCatalogosFalso) Reclutadores(context.Context) ([]string, error) {
	if r.err != nil {
		return nil, r.err
	}
	return []string{"Ana"}, nil
}

func (r *repoCatalogosFalso) Competiciones(context.Context) ([]string, error) {
	if r.err != nil {
		return nil, r.err
	}
	return []string{}, nil
}

func (r *repoCatalogosFalso) Motivos(context.Context) ([]string, error) {
	if r.err != nil {
		return nil, r.err
	}
	return []string{"No cumple perfil"}, nil
}

// repoMetricasFalso devuelve un resumen fijo.
type repoMetricasFalso struct {
	resumen  domain.ResumenMetricas
	err      error
	usuario  domain.Usuario
	desde    time.Time
	hasta    time.Time
	llamadas int
}

func (r *repoMetricasFalso) Calcular(_ context.Context, usuario domain.Usuario, desde, hasta time.Time) (domain.ResumenMetricas, error) {
	r.usuario, r.desde, r.hasta = usuario, desde, hasta
	r.llamadas++
	return r.resumen, r.err
}

// routerConRol arma un router con una sesión del rol indicado y las
// dependencias extra que se le entreguen.
func routerConRol(rol domain.Rol, ajustes ...func(*Options)) http.Handler {
	usuario := domain.Usuario{
		ID:     domain.NewID(),
		Email:  "demo@aquademo.cl",
		Nombre: "Usuario Demo",
		Rol:    rol,
		Activo: true,
	}
	opts := Options{
		Config:      testConfig(),
		Verificador: verificadorStub{identidad: auth.Identidad{UsuarioID: usuario.ID, Email: usuario.Email}},
		Usuarios:    usuariosStub{usuario: usuario},
	}
	for _, ajuste := range ajustes {
		ajuste(&opts)
	}
	return NewRouter(opts)
}

// peticionAutenticada arma una petición con el token de la sesión simulada.
func peticionAutenticada(metodo, ruta string) *http.Request {
	req := httptest.NewRequest(metodo, ruta, nil)
	req.Header.Set("Authorization", "Bearer token")
	return req
}

func TestListarPostulacionesExigePermisoDeTriaje(t *testing.T) {
	router := routerConRol(domain.RolEvaluador, func(o *Options) {
		o.PostulacionesListado = &repoPostulacionesFalso{}
	})

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionAutenticada(http.MethodGet, "/api/postulaciones"))

	if rec.Code != http.StatusForbidden {
		t.Errorf("status = %d, se esperaba %d", rec.Code, http.StatusForbidden)
	}
}

func TestListarPostulacionesDevuelvePagina(t *testing.T) {
	repo := &repoPostulacionesFalso{
		total: 3,
		vistas: []domain.VistaPostulacion{{
			ID:             domain.NewID(),
			NombreCompleto: "Persona Ficticia",
			CargoInteres:   "Operario",
			FamiliaCargo:   "OPERATIVO",
			Estado:         domain.PostulacionPendiente,
			CreatedAt:      time.Date(2026, 10, 1, 12, 0, 0, 0, time.UTC),
			ExpiresAt:      time.Date(2026, 10, 16, 12, 0, 0, 0, time.UTC),
			SLAVencido:     true,
		}},
	}
	router := routerConRol(domain.RolAnalista, func(o *Options) {
		o.PostulacionesListado = repo
	})

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionAutenticada(http.MethodGet, "/api/postulaciones"))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusOK)
	}

	var cuerpo struct {
		Data []struct {
			ID      string `json:"id"`
			Estado  string `json:"estado"`
			SLA     bool   `json:"sla_vencido"`
			Created string `json:"created_at"`
		} `json:"data"`
		Meta metaPaginacion `json:"meta"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &cuerpo); err != nil {
		t.Fatalf("no se pudo decodificar la respuesta: %v", err)
	}
	if len(cuerpo.Data) != 1 {
		t.Fatalf("data tiene %d elementos, se esperaba 1", len(cuerpo.Data))
	}
	if cuerpo.Data[0].Estado != "PENDIENTE" {
		t.Errorf("estado = %q, se esperaba PENDIENTE", cuerpo.Data[0].Estado)
	}
	if !cuerpo.Data[0].SLA {
		t.Error("sla_vencido = false, se esperaba true")
	}
	if cuerpo.Data[0].Created != "2026-10-01T12:00:00Z" {
		t.Errorf("created_at = %q, se esperaba 2026-10-01T12:00:00Z", cuerpo.Data[0].Created)
	}
	if cuerpo.Meta.Total != 3 || cuerpo.Meta.Page != 1 || cuerpo.Meta.PerPage != 25 {
		t.Errorf("meta = %+v, se esperaba total 3, page 1, perPage 25", cuerpo.Meta)
	}
	if cuerpo.Meta.Pages != 1 {
		t.Errorf("meta.Pages = %d, se esperaba 1", cuerpo.Meta.Pages)
	}

	// El correo y la IP hasheados no deben viajar al navegador (REQ-SEC-08).
	crudo := rec.Body.String()
	for _, prohibido := range []string{"correo_hash", "ip_hash", "correoHash", "ipHash"} {
		if strings.Contains(crudo, prohibido) {
			t.Errorf("la respuesta incluye %q, no debe exponerse al navegador", prohibido)
		}
	}
}

func TestListarSolicitudesPasaElUsuarioAlRepositorio(t *testing.T) {
	repo := &repoSolicitudesFalso{total: 1}
	router := routerConRol(domain.RolAnalista, func(o *Options) {
		o.SolicitudesListado = repo
	})

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionAutenticada(http.MethodGet, "/api/solicitudes"))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusOK)
	}
	if repo.usuario.Rol != domain.RolAnalista {
		t.Errorf("el repositorio recibió el rol %q, se esperaba analista", repo.usuario.Rol)
	}
}

func TestListarSolicitudesDevuelveListaVaciaSinInventarDatos(t *testing.T) {
	router := routerConRol(domain.RolJefatura, func(o *Options) {
		o.SolicitudesListado = &repoSolicitudesFalso{total: 0}
	})

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionAutenticada(http.MethodGet, "/api/solicitudes"))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusOK)
	}
	var cuerpo struct {
		Data []any `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &cuerpo); err != nil {
		t.Fatalf("no se pudo decodificar la respuesta: %v", err)
	}
	if cuerpo.Data == nil {
		t.Error("data = null, se esperaba una lista vacía")
	}
	if len(cuerpo.Data) != 0 {
		t.Errorf("data tiene %d elementos, se esperaba 0", len(cuerpo.Data))
	}
}

func TestCatalogosDevuelveFuenteUnica(t *testing.T) {
	router := routerConRol(domain.RolAdmin, func(o *Options) {
		o.Catalogos = &repoCatalogosFalso{}
	})

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionAutenticada(http.MethodGet, "/api/catalogos"))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusOK)
	}
	var cuerpo struct {
		Data catalogosResponse `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &cuerpo); err != nil {
		t.Fatalf("no se pudo decodificar la respuesta: %v", err)
	}
	if len(cuerpo.Data.Familias) != 2 {
		t.Errorf("familias = %v, se esperaban 2", cuerpo.Data.Familias)
	}
	if cuerpo.Data.Estados == nil || len(cuerpo.Data.Estados) != 1 {
		t.Errorf("estados = %v, se esperaba 1 estado", cuerpo.Data.Estados)
	}
}

func TestMetricasDevuelveResumenReal(t *testing.T) {
	repo := &repoMetricasFalso{resumen: domain.ResumenMetricas{
		Total:        2,
		PorCategoria: []domain.ConteoCategoria{{Categoria: "Recomendado", Cantidad: 2}},
	}}
	router := routerConRol(domain.RolJefatura, func(o *Options) {
		o.Metricas = repo
	})

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionAutenticada(http.MethodGet, "/api/metricas"))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusOK)
	}
	var cuerpo struct {
		Data domain.ResumenMetricas `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &cuerpo); err != nil {
		t.Fatalf("no se pudo decodificar la respuesta: %v", err)
	}
	if cuerpo.Data.Total != 2 {
		t.Errorf("total = %d, se esperaba 2", cuerpo.Data.Total)
	}
}

func TestMetricasRechazaRangoInvalido(t *testing.T) {
	router := routerConRol(domain.RolJefatura, func(o *Options) {
		o.Metricas = &repoMetricasFalso{}
	})

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionAutenticada(http.MethodGet, "/api/metricas?desde=ayer"))

	if rec.Code != http.StatusBadRequest {
		t.Errorf("status = %d, se esperaba %d", rec.Code, http.StatusBadRequest)
	}
}

func TestMetricasSinPermisoDeLectura(t *testing.T) {
	repo := &repoMetricasFalso{}
	router := routerConRol(domain.RolEvaluador, func(o *Options) {
		o.Metricas = repo
	})

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionAutenticada(http.MethodGet, "/api/metricas"))

	if rec.Code != http.StatusForbidden {
		t.Errorf("status = %d, se esperaba %d", rec.Code, http.StatusForbidden)
	}
	if repo.llamadas != 0 {
		t.Error("se consultaron metricas sin permiso")
	}
}

func TestMetricasPasaUsuarioYRangoAlRepositorio(t *testing.T) {
	for _, rol := range []domain.Rol{domain.RolAnalista, domain.RolAdmin, domain.RolJefatura} {
		t.Run(string(rol), func(t *testing.T) {
			repo := &repoMetricasFalso{}
			var usuario domain.Usuario
			router := routerConRol(rol, func(o *Options) {
				usuario = o.Usuarios.(usuariosStub).usuario
				o.Metricas = repo
			})
			rec := httptest.NewRecorder()
			router.ServeHTTP(rec, peticionAutenticada(http.MethodGet, "/api/metricas?desde=2026-10-01&hasta=2026-10-19"))
			if rec.Code != http.StatusOK {
				t.Fatalf("status = %d, se esperaba 200", rec.Code)
			}
			if repo.usuario != usuario || repo.llamadas != 1 {
				t.Errorf("usuario o llamadas incorrectos: %+v, %d", repo.usuario, repo.llamadas)
			}
			if repo.desde.Format("2006-01-02") != "2026-10-01" || repo.hasta.Format("2006-01-02") != "2026-10-19" {
				t.Errorf("rango incorrecto: %v, %v", repo.desde, repo.hasta)
			}
		})
	}
}
