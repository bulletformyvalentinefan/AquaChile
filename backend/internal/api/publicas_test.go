package api

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/textproto"
	"strings"
	"testing"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/config"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/storage"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/store/memoria"
)

func pdfBytes() []byte {
	return append([]byte("%PDF-1.7\n"), bytes.Repeat([]byte("x"), 32)...)
}

func camposValidos() map[string]string {
	return map[string]string{
		"nombre_completo": "Ana Pérez",
		"correo":          "ana@demo.cl",
		"cargo_interes":   "Operario de planta",
		"familia_cargo":   "operativo",
		"consentimiento":  "true",
	}
}

func escribirCV(escritor *multipart.Writer, nombre, mime string, contenido []byte) {
	cabecera := make(textproto.MIMEHeader)
	cabecera.Set("Content-Disposition", fmt.Sprintf(`form-data; name="cv"; filename="%s"`, nombre))
	cabecera.Set("Content-Type", mime)
	parte, _ := escritor.CreatePart(cabecera)
	_, _ = parte.Write(contenido)
}

func peticionPostulacion(campos map[string]string, archivoCV, mimeCV string, contenidoCV []byte) *http.Request {
	var cuerpo bytes.Buffer
	escritor := multipart.NewWriter(&cuerpo)
	for clave, valor := range campos {
		_ = escritor.WriteField(clave, valor)
	}
	if archivoCV != "" {
		escribirCV(escritor, archivoCV, mimeCV, contenidoCV)
	}
	_ = escritor.Close()

	req := httptest.NewRequest(http.MethodPost, "/api/public/postulaciones", &cuerpo)
	req.Header.Set("Content-Type", escritor.FormDataContentType())
	return req
}

func routerPublico(t *testing.T, limitador *Limitador) (http.Handler, *memoria.Postulaciones) {
	t.Helper()
	return routerPublicoCon(t, limitador, storage.NuevaMemoria())
}

func routerPublicoCon(t *testing.T, limitador *Limitador, almacen *storage.Memoria) (http.Handler, *memoria.Postulaciones) {
	t.Helper()
	repo := memoria.NuevasPostulaciones()
	if limitador == nil {
		limitador = NuevoLimitador(100, 200)
	}
	router := NewRouter(Options{
		Config:         config.Config{Env: config.EnvTest, CORSOrigins: []string{"http://localhost:5173"}},
		Postulaciones:  repo,
		Almacenamiento: almacen,
		Limitador:      limitador,
		PIIHashSecret:  "secreto-prueba",
		Ahora:          func() time.Time { return time.Unix(1_700_000_000, 0) },
	})
	return router, repo
}

func TestFamiliasPublicas(t *testing.T) {
	router, _ := routerPublico(t, nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/public/familias", nil))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusOK)
	}
	var body familiasResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("respuesta no es JSON: %v", err)
	}
	if body.Total != 14 || len(body.Familias) != 14 {
		t.Fatalf("total = %d, familias = %d", body.Total, len(body.Familias))
	}
	if body.Familias[0] != "OPERATIVO" {
		t.Errorf("primera familia = %q", body.Familias[0])
	}
}

func TestCrearPostulacionValida(t *testing.T) {
	router, repo := routerPublico(t, nil)
	req := peticionPostulacion(camposValidos(), "cv.pdf", "application/pdf", pdfBytes())
	req.Header.Set("Idempotency-Key", "clave-valida")

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("status = %d (%s), se esperaba %d", rec.Code, rec.Body.String(), http.StatusCreated)
	}
	var body postulacionResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("respuesta no es JSON: %v", err)
	}
	if _, err := domain.ParseID(body.ID); err != nil {
		t.Errorf("id de respuesta no es UUID: %v", err)
	}
	if body.Estado != string(domain.PostulacionPendiente) {
		t.Errorf("estado = %q", body.Estado)
	}
	if repo.Total() != 1 {
		t.Fatalf("Total = %d, se esperaba 1", repo.Total())
	}

	guardada, ok := repo.PorIdempotencyKey(context.Background(), "clave-valida")
	if !ok {
		t.Fatal("no se encontró la postulación por clave")
	}
	if len(guardada.CorreoHash) != 64 || guardada.CorreoHash == "ana@demo.cl" {
		t.Errorf("CorreoHash = %q, no debe ser el correo en claro", guardada.CorreoHash)
	}
	if len(guardada.IPHash) != 64 {
		t.Errorf("IPHash = %q, se esperaba hash de 64", guardada.IPHash)
	}
	if guardada.FamiliaCargo != "OPERATIVO" {
		t.Errorf("FamiliaCargo = %q, se esperaba canonicalizada", guardada.FamiliaCargo)
	}
	if guardada.Documento.Bytes != int64(len(pdfBytes())) {
		t.Errorf("Documento.Bytes = %d", guardada.Documento.Bytes)
	}
}

func TestCrearPostulacionIdempotente(t *testing.T) {
	router, repo := routerPublico(t, nil)

	primera := peticionPostulacion(camposValidos(), "cv.pdf", "application/pdf", pdfBytes())
	primera.Header.Set("Idempotency-Key", "misma-clave")
	recUno := httptest.NewRecorder()
	router.ServeHTTP(recUno, primera)

	segunda := peticionPostulacion(camposValidos(), "cv.pdf", "application/pdf", pdfBytes())
	segunda.Header.Set("Idempotency-Key", "misma-clave")
	recDos := httptest.NewRecorder()
	router.ServeHTTP(recDos, segunda)

	if recUno.Code != http.StatusCreated {
		t.Fatalf("primera = %d, se esperaba 201", recUno.Code)
	}
	if recDos.Code != http.StatusOK {
		t.Fatalf("segunda = %d, se esperaba 200", recDos.Code)
	}
	var uno, dos postulacionResponse
	_ = json.Unmarshal(recUno.Body.Bytes(), &uno)
	_ = json.Unmarshal(recDos.Body.Bytes(), &dos)
	if uno.ID != dos.ID {
		t.Errorf("idempotencia rota: %s != %s", uno.ID, dos.ID)
	}
	if repo.Total() != 1 {
		t.Errorf("Total = %d, se esperaba 1", repo.Total())
	}
}

func TestCrearPostulacionHoneypot(t *testing.T) {
	router, repo := routerPublico(t, nil)
	campos := camposValidos()
	campos["trampa"] = "http://spam.example"

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionPostulacion(campos, "", "", nil))

	if rec.Code != http.StatusAccepted {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusAccepted)
	}
	if repo.Total() != 0 {
		t.Errorf("Total = %d, el bot no debía persistirse", repo.Total())
	}
}

func TestCrearPostulacionValidacion(t *testing.T) {
	router, repo := routerPublico(t, nil)
	campos := camposValidos()
	campos["correo"] = "sin-arroba"
	campos["consentimiento"] = "false"

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionPostulacion(campos, "cv.pdf", "application/pdf", pdfBytes()))

	if rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("status = %d (%s), se esperaba 422", rec.Code, rec.Body.String())
	}
	var body validacionResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("respuesta no es JSON: %v", err)
	}
	if _, ok := body.Campos["correo"]; !ok {
		t.Errorf("campos = %v, faltaba correo", body.Campos)
	}
	if _, ok := body.Campos["consentimiento"]; !ok {
		t.Errorf("campos = %v, faltaba consentimiento", body.Campos)
	}
	if repo.Total() != 0 {
		t.Errorf("Total = %d, no debía persistirse", repo.Total())
	}
}

func TestCrearPostulacionSinCV(t *testing.T) {
	router, _ := routerPublico(t, nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionPostulacion(camposValidos(), "", "", nil))

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, se esperaba 400", rec.Code)
	}
	if code := codigoError(t, rec); code != "ARCHIVO_INVALIDO" {
		t.Errorf("código = %q, se esperaba ARCHIVO_INVALIDO", code)
	}
}

func TestCrearPostulacionCVInvalido(t *testing.T) {
	router, _ := routerPublico(t, nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionPostulacion(camposValidos(), "cv.exe", "application/octet-stream", pdfBytes()))

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, se esperaba 400", rec.Code)
	}
}

func TestCrearPostulacionCuerpoNoMultipart(t *testing.T) {
	router, _ := routerPublico(t, nil)
	req := httptest.NewRequest(http.MethodPost, "/api/public/postulaciones", strings.NewReader(`{"x":1}`))
	req.Header.Set("Content-Type", "application/json")

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, se esperaba 400", rec.Code)
	}
	if code := codigoError(t, rec); code != "SOLICITUD_INVALIDA" {
		t.Errorf("código = %q, se esperaba SOLICITUD_INVALIDA", code)
	}
}

func TestCrearPostulacionSinConfigurar(t *testing.T) {
	router := NewRouter(Options{Config: testConfig()})
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionPostulacion(camposValidos(), "cv.pdf", "application/pdf", pdfBytes()))

	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, se esperaba 503", rec.Code)
	}
	if code := codigoError(t, rec); code != "PUBLICO_NO_CONFIGURADO" {
		t.Errorf("código = %q, se esperaba PUBLICO_NO_CONFIGURADO", code)
	}
}

func TestCrearPostulacionRateLimited(t *testing.T) {
	router, _ := routerPublico(t, NuevoLimitador(1, 1))

	primera := httptest.NewRecorder()
	router.ServeHTTP(primera, peticionPostulacion(camposValidos(), "cv.pdf", "application/pdf", pdfBytes()))
	if primera.Code != http.StatusCreated {
		t.Fatalf("primera = %d, se esperaba 201", primera.Code)
	}

	segunda := httptest.NewRecorder()
	router.ServeHTTP(segunda, peticionPostulacion(camposValidos(), "cv.pdf", "application/pdf", pdfBytes()))
	if segunda.Code != http.StatusTooManyRequests {
		t.Fatalf("segunda = %d, se esperaba 429", segunda.Code)
	}
	if segunda.Header().Get("Retry-After") == "" {
		t.Error("faltaba Retry-After")
	}
}

func TestIPDe(t *testing.T) {
	conReenvio := httptest.NewRequest(http.MethodPost, "/", nil)
	conReenvio.Header.Set("X-Forwarded-For", "203.0.113.7, 10.0.0.1")
	if got := ipDe(conReenvio); got != "203.0.113.7" {
		t.Errorf("ipDe = %q, se esperaba 203.0.113.7", got)
	}

	directa := httptest.NewRequest(http.MethodPost, "/", nil)
	directa.RemoteAddr = "198.51.100.9:5555"
	if got := ipDe(directa); got != "198.51.100.9" {
		t.Errorf("ipDe = %q, se esperaba 198.51.100.9", got)
	}
}

func TestCrearPostulacionGuardaElCVEnElBucketPrivado(t *testing.T) {
	almacen := storage.NuevaMemoria()
	router, repo := routerPublicoCon(t, nil, almacen)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionPostulacion(camposValidos(), "cv.pdf", "application/pdf", pdfBytes()))

	if rec.Code != http.StatusCreated {
		t.Fatalf("status = %d (%s), se esperaba 201", rec.Code, rec.Body.String())
	}
	if almacen.Total() != 1 || repo.Total() != 1 {
		t.Fatalf("objetos en storage = %d, postulaciones = %d; se esperaba 1 y 1", almacen.Total(), repo.Total())
	}
}

func TestCrearPostulacionNoConfirmaSiFallaElAlmacenamiento(t *testing.T) {
	almacen := storage.NuevaMemoria()
	almacen.FallarSubida = true
	router, repo := routerPublicoCon(t, nil, almacen)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionPostulacion(camposValidos(), "cv.pdf", "application/pdf", pdfBytes()))

	if rec.Code != http.StatusBadGateway {
		t.Fatalf("status = %d, se esperaba 502", rec.Code)
	}
	if code := codigoError(t, rec); code != "ALMACENAMIENTO" {
		t.Errorf("código = %q, se esperaba ALMACENAMIENTO", code)
	}
	if repo.Total() != 0 {
		t.Errorf("no debía quedar una postulación sin su CV; hay %d", repo.Total())
	}
}
