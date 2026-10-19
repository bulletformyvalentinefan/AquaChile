package memoria

import (
	"context"
	"sync"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Postulaciones es un repositorio de postulaciones en memoria.
type Postulaciones struct {
	mu       sync.RWMutex
	porID    map[domain.ID]domain.PostulacionPublica
	porClave map[string]domain.ID
}

// NuevasPostulaciones crea un repositorio vacío.
func NuevasPostulaciones() *Postulaciones {
	return &Postulaciones{
		porID:    make(map[domain.ID]domain.PostulacionPublica),
		porClave: make(map[string]domain.ID),
	}
}

// Crear guarda la postulación cuidando la idempotencia por clave.
func (p *Postulaciones) Crear(_ context.Context, postulacion domain.PostulacionPublica) (domain.PostulacionPublica, error) {
	p.mu.Lock()
	defer p.mu.Unlock()

	if postulacion.IdempotencyKey != "" {
		if id, ok := p.porClave[postulacion.IdempotencyKey]; ok {
			return p.porID[id], nil
		}
	}

	if postulacion.ID.IsNil() {
		postulacion.ID = domain.NewID()
	}
	p.porID[postulacion.ID] = postulacion
	if postulacion.IdempotencyKey != "" {
		p.porClave[postulacion.IdempotencyKey] = postulacion.ID
	}
	return postulacion, nil
}

// PorIdempotencyKey busca una postulación por su clave.
func (p *Postulaciones) PorIdempotencyKey(_ context.Context, clave string) (domain.PostulacionPublica, bool) {
	p.mu.RLock()
	defer p.mu.RUnlock()

	id, ok := p.porClave[clave]
	if !ok {
		return domain.PostulacionPublica{}, false
	}
	return p.porID[id], true
}

// Total devuelve cuántas postulaciones hay guardadas (útil en pruebas).
func (p *Postulaciones) Total() int {
	p.mu.RLock()
	defer p.mu.RUnlock()
	return len(p.porID)
}
