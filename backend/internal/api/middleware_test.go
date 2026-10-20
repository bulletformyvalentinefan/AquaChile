package api

import (
	"bytes"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func testLogger() *slog.Logger {
	return slog.New(slog.NewTextHandler(&bytes.Buffer{}, nil))
}

func TestRequestIDPreservesIncomingHeader(t *testing.T) {
	var got string
	handler := RequestID(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		got = RequestIDFromContext(r.Context())
	}))

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Header.Set("X-Request-ID", "abc-123")
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if got != "abc-123" {
		t.Errorf("request id en contexto = %q, se esperaba abc-123", got)
	}
	if header := rec.Header().Get("X-Request-ID"); header != "abc-123" {
		t.Errorf("X-Request-ID = %q, se esperaba abc-123", header)
	}
}

func TestRequestIDGeneratesWhenMissing(t *testing.T) {
	var got string
	handler := RequestID(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		got = RequestIDFromContext(r.Context())
	}))

	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))

	if len(got) != 32 {
		t.Errorf("request id generado = %q, se esperaban 32 caracteres hex", got)
	}
	if header := rec.Header().Get("X-Request-ID"); header != got {
		t.Errorf("X-Request-ID = %q, se esperaba %q", header, got)
	}
}

func TestRequestIDRechazaValoresInvalidos(t *testing.T) {
	for _, entrada := range []string{"con espacio", "largo/" + strings.Repeat("a", 80), "salto\nde-linea"} {
		var got string
		handler := RequestID(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
			got = RequestIDFromContext(r.Context())
		}))

		req := httptest.NewRequest(http.MethodGet, "/", nil)
		req.Header.Set("X-Request-ID", entrada)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if got == entrada {
			t.Errorf("el request id %q se aceptó sin validar", entrada)
		}
		if len(got) != 32 {
			t.Errorf("request id = %q, se esperaban 32 caracteres hex", got)
		}
		if header := rec.Header().Get("X-Request-ID"); header != got {
			t.Errorf("X-Request-ID = %q, se esperaba %q", header, got)
		}
	}
}

func TestRequestLoggerLogsStatusAndPath(t *testing.T) {
	var buffer bytes.Buffer
	logger := slog.New(slog.NewJSONHandler(&buffer, nil))
	handler := RequestLogger(logger)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusTeapot)
	}))

	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/x", nil))

	out := buffer.String()
	if !strings.Contains(out, `"status":418`) {
		t.Errorf("log = %q, se esperaba status 418", out)
	}
	if !strings.Contains(out, `"path":"/x"`) {
		t.Errorf("log = %q, se esperaba path /x", out)
	}
}

func TestRecovererReturnsInternalError(t *testing.T) {
	handler := Recoverer(testLogger())(http.HandlerFunc(func(_ http.ResponseWriter, _ *http.Request) {
		panic("boom")
	}))

	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))

	if rec.Code != http.StatusInternalServerError {
		t.Errorf("status = %d, se esperaba %d", rec.Code, http.StatusInternalServerError)
	}
	if !strings.Contains(rec.Body.String(), "INTERNAL_ERROR") {
		t.Errorf("body = %q, se esperaba INTERNAL_ERROR", rec.Body.String())
	}
}

func TestCORSAllowsConfiguredOrigin(t *testing.T) {
	handler := CORS([]string{"https://app.example.cl"})(okHandler())

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Header.Set("Origin", "https://app.example.cl")
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "https://app.example.cl" {
		t.Errorf("Allow-Origin = %q, se esperaba el origen permitido", got)
	}
}

func TestCORSRejectsUnknownOrigin(t *testing.T) {
	handler := CORS([]string{"https://app.example.cl"})(okHandler())

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Header.Set("Origin", "https://malicioso.example")
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "" {
		t.Errorf("Allow-Origin = %q, se esperaba vacío", got)
	}
}

func TestCORSAllowsWildcard(t *testing.T) {
	handler := CORS([]string{"*"})(okHandler())

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Header.Set("Origin", "https://cualquiera.example")
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "*" {
		t.Errorf("Allow-Origin = %q, se esperaba *", got)
	}
}

func TestCORSHandlesPreflight(t *testing.T) {
	handler := CORS([]string{"https://app.example.cl"})(okHandler())

	req := httptest.NewRequest(http.MethodOptions, "/", nil)
	req.Header.Set("Origin", "https://app.example.cl")
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if rec.Code != http.StatusNoContent {
		t.Errorf("status = %d, se esperaba %d", rec.Code, http.StatusNoContent)
	}
	if got := rec.Header().Get("Access-Control-Allow-Methods"); got == "" {
		t.Error("Access-Control-Allow-Methods vacío en preflight")
	}
}

func okHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	})
}
