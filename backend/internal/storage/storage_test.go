package storage

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

func TestNuevoSupabaseExigeURLYClave(t *testing.T) {
	if _, err := NuevoSupabase("", "clave"); err == nil {
		t.Fatal("sin URL debía fallar")
	}
	if _, err := NuevoSupabase("https://example.supabase.co", " "); err == nil {
		t.Fatal("sin clave debía fallar")
	}
}

func TestSupabaseSubeDescargaYElimina(t *testing.T) {
	objetos := map[string][]byte{}
	servidor := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("apikey") != "sb_secret_test" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		if r.Header.Get("Authorization") != "" {
			t.Errorf("una clave sb_secret no debe ir en Authorization")
		}
		switch {
		case r.Method == http.MethodPost && strings.HasPrefix(r.URL.Path, "/storage/v1/object/cv/"):
			if r.Header.Get("x-upsert") != "false" {
				t.Errorf("la subida no debe sobrescribir")
			}
			cuerpo, _ := io.ReadAll(r.Body)
			objetos[strings.TrimPrefix(r.URL.Path, "/storage/v1/object/cv/")] = cuerpo
		case r.Method == http.MethodGet && strings.HasPrefix(r.URL.Path, "/storage/v1/object/cv/"):
			contenido, ok := objetos[strings.TrimPrefix(r.URL.Path, "/storage/v1/object/cv/")]
			if !ok {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			_, _ = w.Write(contenido)
		case r.Method == http.MethodDelete && r.URL.Path == "/storage/v1/object/cv":
			var cuerpo struct{ Prefixes []string }
			_ = json.NewDecoder(r.Body).Decode(&cuerpo)
			for _, ruta := range cuerpo.Prefixes {
				delete(objetos, ruta)
			}
		case r.Method == http.MethodGet && r.URL.Path == "/storage/v1/bucket/cv":
		default:
			w.WriteHeader(http.StatusBadRequest)
		}
	}))
	defer servidor.Close()

	cliente, err := NuevoSupabase(servidor.URL+"/", "sb_secret_test", "cv")
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	if err := cliente.Subir(ctx, "cv", "postulaciones/a/cv.pdf", "application/pdf", []byte("%PDF-1")); err != nil {
		t.Fatalf("Subir: %v", err)
	}
	contenido, err := cliente.Descargar(ctx, "cv", "postulaciones/a/cv.pdf")
	if err != nil || string(contenido) != "%PDF-1" {
		t.Fatalf("Descargar = %q, %v", contenido, err)
	}
	if err := cliente.Check(ctx); err != nil {
		t.Fatalf("Check: %v", err)
	}
	if err := cliente.Eliminar(ctx, "cv", "postulaciones/a/cv.pdf"); err != nil {
		t.Fatalf("Eliminar: %v", err)
	}
	if _, err := cliente.Descargar(ctx, "cv", "postulaciones/a/cv.pdf"); !errors.Is(err, domain.ErrNoEncontrado) {
		t.Fatalf("tras eliminar se esperaba ErrNoEncontrado, vino %v", err)
	}
}

func TestSupabaseInformaErroresDelServidor(t *testing.T) {
	servidor := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusInternalServerError)
		_, _ = w.Write([]byte("fallo"))
	}))
	defer servidor.Close()
	cliente, _ := NuevoSupabase(servidor.URL, "eyJlegacy")
	err := cliente.Subir(context.Background(), "cv", "x.pdf", "application/pdf", []byte("%PDF"))
	if err == nil || !strings.Contains(err.Error(), "500") {
		t.Fatalf("se esperaba el error 500, vino %v", err)
	}
}

func TestMemoriaNoSobrescribeYSimulaFallos(t *testing.T) {
	m := NuevaMemoria()
	ctx := context.Background()
	if err := m.Subir(ctx, "cv", "a.pdf", "", []byte("1")); err != nil {
		t.Fatal(err)
	}
	if err := m.Subir(ctx, "cv", "a.pdf", "", []byte("2")); err == nil {
		t.Fatal("no debía sobrescribir")
	}
	m.FallarSubida = true
	if err := m.Subir(ctx, "cv", "b.pdf", "", []byte("1")); err == nil {
		t.Fatal("la subida forzada debía fallar")
	}
	_ = m.Eliminar(ctx, "cv", "a.pdf")
	if m.Existe("cv", "a.pdf") || m.Total() != 0 {
		t.Fatal("Eliminar no borró el objeto")
	}
}
