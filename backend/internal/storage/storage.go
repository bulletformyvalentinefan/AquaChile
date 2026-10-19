// Package storage guarda los documentos (CV, descriptores, informes) en
// buckets privados. Supabase implementa el almacenamiento real vía la API de
// Storage con la clave secreta del servidor; Memoria sirve para desarrollo y
// pruebas. El navegador nunca recibe rutas ni URLs públicas: descarga a
// través de la API, que autoriza cada petición (REQ-STO-04).
package storage

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Supabase habla con la API de Storage de un proyecto Supabase.
type Supabase struct {
	base    string
	clave   string
	buckets []string
	http    *http.Client
}

// NuevoSupabase crea el cliente. buckets son los que se verifican en /readyz.
func NuevoSupabase(supabaseURL, claveSecreta string, buckets ...string) (*Supabase, error) {
	supabaseURL = strings.TrimRight(strings.TrimSpace(supabaseURL), "/")
	if supabaseURL == "" || strings.TrimSpace(claveSecreta) == "" {
		return nil, errors.New("storage: faltan SUPABASE_URL o la clave secreta")
	}
	if _, err := url.Parse(supabaseURL); err != nil {
		return nil, fmt.Errorf("storage: SUPABASE_URL inválida: %w", err)
	}
	return &Supabase{
		base:    supabaseURL + "/storage/v1",
		clave:   claveSecreta,
		buckets: buckets,
		http:    &http.Client{Timeout: 30 * time.Second},
	}, nil
}

// autenticar agrega las cabeceras de la clave secreta. Las claves nuevas
// (sb_secret_…) van en apikey; las heredadas (JWT service_role) también en
// Authorization.
func (s *Supabase) autenticar(peticion *http.Request) {
	peticion.Header.Set("apikey", s.clave)
	if strings.HasPrefix(s.clave, "eyJ") {
		peticion.Header.Set("Authorization", "Bearer "+s.clave)
	}
}

func (s *Supabase) objeto(bucket, ruta string) string {
	segmentos := strings.Split(ruta, "/")
	for i, segmento := range segmentos {
		segmentos[i] = url.PathEscape(segmento)
	}
	return s.base + "/object/" + url.PathEscape(bucket) + "/" + strings.Join(segmentos, "/")
}

// Subir guarda el archivo; falla si la ruta ya existe (no sobrescribe).
func (s *Supabase) Subir(ctx context.Context, bucket, ruta, mime string, contenido []byte) error {
	peticion, err := http.NewRequestWithContext(ctx, http.MethodPost, s.objeto(bucket, ruta), bytes.NewReader(contenido))
	if err != nil {
		return err
	}
	s.autenticar(peticion)
	peticion.Header.Set("Content-Type", mime)
	peticion.Header.Set("x-upsert", "false")
	return s.ejecutar(peticion, nil)
}

// Descargar lee el archivo completo.
func (s *Supabase) Descargar(ctx context.Context, bucket, ruta string) ([]byte, error) {
	peticion, err := http.NewRequestWithContext(ctx, http.MethodGet, s.objeto(bucket, ruta), nil)
	if err != nil {
		return nil, err
	}
	s.autenticar(peticion)
	var contenido []byte
	err = s.ejecutar(peticion, func(cuerpo io.Reader) error {
		leido, err := io.ReadAll(io.LimitReader(cuerpo, domain.TamanoMaximoCV*4))
		contenido = leido
		return err
	})
	return contenido, err
}

// Eliminar borra el archivo. Se usa al revertir una carga fallida.
func (s *Supabase) Eliminar(ctx context.Context, bucket, ruta string) error {
	cuerpo, _ := json.Marshal(map[string][]string{"prefixes": {ruta}})
	peticion, err := http.NewRequestWithContext(ctx, http.MethodDelete,
		s.base+"/object/"+url.PathEscape(bucket), bytes.NewReader(cuerpo))
	if err != nil {
		return err
	}
	s.autenticar(peticion)
	peticion.Header.Set("Content-Type", "application/json")
	return s.ejecutar(peticion, nil)
}

// Check verifica que los buckets configurados existan (para /readyz).
func (s *Supabase) Check(ctx context.Context) error {
	for _, bucket := range s.buckets {
		peticion, err := http.NewRequestWithContext(ctx, http.MethodGet, s.base+"/bucket/"+url.PathEscape(bucket), nil)
		if err != nil {
			return err
		}
		s.autenticar(peticion)
		if err := s.ejecutar(peticion, nil); err != nil {
			return fmt.Errorf("bucket %s: %w", bucket, err)
		}
	}
	return nil
}

func (s *Supabase) ejecutar(peticion *http.Request, leer func(io.Reader) error) error {
	respuesta, err := s.http.Do(peticion)
	if err != nil {
		return fmt.Errorf("storage no disponible: %w", err)
	}
	defer func() { _ = respuesta.Body.Close() }()
	if respuesta.StatusCode == http.StatusNotFound {
		return domain.ErrNoEncontrado
	}
	if respuesta.StatusCode < 200 || respuesta.StatusCode > 299 {
		detalle, _ := io.ReadAll(io.LimitReader(respuesta.Body, 512))
		return fmt.Errorf("storage respondió %d: %s", respuesta.StatusCode, strings.TrimSpace(string(detalle)))
	}
	if leer != nil {
		return leer(respuesta.Body)
	}
	return nil
}

// Memoria es un almacenamiento en memoria para desarrollo y pruebas.
type Memoria struct {
	mu      sync.RWMutex
	objetos map[string][]byte
	// FallarSubida fuerza un error en Subir (pruebas de carga fallida).
	FallarSubida bool
}

// NuevaMemoria crea un almacenamiento vacío.
func NuevaMemoria() *Memoria {
	return &Memoria{objetos: map[string][]byte{}}
}

func clave(bucket, ruta string) string { return bucket + "/" + ruta }

// Subir guarda una copia del contenido; falla si la ruta ya existe.
func (m *Memoria) Subir(_ context.Context, bucket, ruta, _ string, contenido []byte) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.FallarSubida {
		return errors.New("storage en memoria: subida forzada a fallar")
	}
	if _, existe := m.objetos[clave(bucket, ruta)]; existe {
		return fmt.Errorf("storage en memoria: %s ya existe", ruta)
	}
	m.objetos[clave(bucket, ruta)] = append([]byte(nil), contenido...)
	return nil
}

// Descargar devuelve una copia del contenido o ErrNoEncontrado.
func (m *Memoria) Descargar(_ context.Context, bucket, ruta string) ([]byte, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	contenido, ok := m.objetos[clave(bucket, ruta)]
	if !ok {
		return nil, domain.ErrNoEncontrado
	}
	return append([]byte(nil), contenido...), nil
}

// Eliminar borra el objeto si existe.
func (m *Memoria) Eliminar(_ context.Context, bucket, ruta string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.objetos, clave(bucket, ruta))
	return nil
}

// Existe indica si hay un objeto en la ruta (para pruebas).
func (m *Memoria) Existe(bucket, ruta string) bool {
	m.mu.RLock()
	defer m.mu.RUnlock()
	_, ok := m.objetos[clave(bucket, ruta)]
	return ok
}

// Total devuelve cuántos objetos hay guardados (para pruebas).
func (m *Memoria) Total() int {
	m.mu.RLock()
	defer m.mu.RUnlock()
	return len(m.objetos)
}

// Check siempre responde bien.
func (m *Memoria) Check(context.Context) error { return nil }
