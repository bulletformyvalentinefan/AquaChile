package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestWriteJSON(t *testing.T) {
	rec := httptest.NewRecorder()

	writeJSON(rec, http.StatusCreated, map[string]string{"status": "ok"})

	if rec.Code != http.StatusCreated {
		t.Errorf("status = %d, se esperaba %d", rec.Code, http.StatusCreated)
	}
	if got := rec.Header().Get("Content-Type"); got != "application/json; charset=utf-8" {
		t.Errorf("Content-Type = %q, se esperaba application/json; charset=utf-8", got)
	}
	var body map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("no se pudo decodificar la respuesta: %v", err)
	}
	if body["status"] != "ok" {
		t.Errorf("body.status = %q, se esperaba ok", body["status"])
	}
}

func TestWriteJSONNilBody(t *testing.T) {
	rec := httptest.NewRecorder()

	writeJSON(rec, http.StatusNoContent, nil)

	if rec.Code != http.StatusNoContent {
		t.Errorf("status = %d, se esperaba %d", rec.Code, http.StatusNoContent)
	}
	if rec.Body.Len() != 0 {
		t.Errorf("body = %q, se esperaba vacío", rec.Body.String())
	}
}

func TestErrorBody(t *testing.T) {
	body := errorBody("NOT_FOUND", "no existe")

	if body.Error.Code != "NOT_FOUND" {
		t.Errorf("code = %q, se esperaba NOT_FOUND", body.Error.Code)
	}
	if body.Error.Message != "no existe" {
		t.Errorf("message = %q, se esperaba no existe", body.Error.Message)
	}
}
