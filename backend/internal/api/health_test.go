package api

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/config"
)

type stubChecker struct {
	err error
}

func (s stubChecker) Check(_ context.Context) error {
	return s.err
}

func testConfig() config.Config {
	return config.Config{
		Env:         config.EnvTest,
		CORSOrigins: []string{"http://localhost:5173"},
	}
}

func TestHealthz(t *testing.T) {
	router := NewRouter(Options{Config: testConfig()})
	rec := httptest.NewRecorder()

	router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/healthz", nil))

	if rec.Code != http.StatusOK {
		t.Errorf("status = %d, se esperaba %d", rec.Code, http.StatusOK)
	}
	var body map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("respuesta no es JSON válido: %v", err)
	}
	if body["status"] != "ok" {
		t.Errorf("status = %v, se esperaba ok", body["status"])
	}
	if body["service"] != "aquachile-api" {
		t.Errorf("service = %v, se esperaba aquachile-api", body["service"])
	}
}

func TestReadyzWithoutDependencies(t *testing.T) {
	router := NewRouter(Options{Config: testConfig()})
	rec := httptest.NewRecorder()

	router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/readyz", nil))

	if rec.Code != http.StatusOK {
		t.Errorf("status = %d, se esperaba %d", rec.Code, http.StatusOK)
	}
	var body struct {
		Status string        `json:"status"`
		Checks []healthCheck `json:"checks"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("respuesta no es JSON válido: %v", err)
	}
	if body.Status != "ok" {
		t.Errorf("status = %q, se esperaba ok", body.Status)
	}
	if len(body.Checks) != 3 {
		t.Fatalf("checks = %d, se esperaban 3", len(body.Checks))
	}
	for _, check := range body.Checks {
		if check.Name == "api" {
			continue
		}
		if check.Status != "not_configured" {
			t.Errorf("check %q = %q, se esperaba not_configured", check.Name, check.Status)
		}
	}
}

func TestReadyzDegradedWhenDependencyFails(t *testing.T) {
	router := NewRouter(Options{
		Config: testConfig(),
		Readiness: Readiness{
			Database: stubChecker{err: errors.New("sin conexión")},
		},
	})
	rec := httptest.NewRecorder()

	router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/readyz", nil))

	if rec.Code != http.StatusServiceUnavailable {
		t.Errorf("status = %d, se esperaba %d", rec.Code, http.StatusServiceUnavailable)
	}
	var body struct {
		Status string        `json:"status"`
		Checks []healthCheck `json:"checks"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("respuesta no es JSON válido: %v", err)
	}
	if body.Status != "degraded" {
		t.Errorf("status = %q, se esperaba degraded", body.Status)
	}
	found := false
	for _, check := range body.Checks {
		if check.Name == "database" {
			found = true
			if check.Status != "error" {
				t.Errorf("check database = %q, se esperaba error", check.Status)
			}
		}
	}
	if !found {
		t.Error("no se encontró el check de database")
	}
}
