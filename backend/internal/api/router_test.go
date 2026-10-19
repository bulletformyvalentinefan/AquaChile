package api

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRouterNotFound(t *testing.T) {
	router := NewRouter(Options{Config: testConfig()})
	rec := httptest.NewRecorder()

	router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/no-existe", nil))

	if rec.Code != http.StatusNotFound {
		t.Errorf("status = %d, se esperaba %d", rec.Code, http.StatusNotFound)
	}
}

func TestRouterMethodNotAllowed(t *testing.T) {
	router := NewRouter(Options{Config: testConfig()})
	rec := httptest.NewRecorder()

	router.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/healthz", nil))

	if rec.Code != http.StatusMethodNotAllowed {
		t.Errorf("status = %d, se esperaba %d", rec.Code, http.StatusMethodNotAllowed)
	}
}

func TestRouterAppliesCORS(t *testing.T) {
	cfg := testConfig()
	cfg.CORSOrigins = []string{"https://app.example.cl"}
	router := NewRouter(Options{Config: cfg})

	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	req.Header.Set("Origin", "https://app.example.cl")
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "https://app.example.cl" {
		t.Errorf("Allow-Origin = %q, se esperaba el origen permitido", got)
	}
}
