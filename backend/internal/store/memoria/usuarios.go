// Package memoria ofrece repositorios en memoria para desarrollo y pruebas.
// No reemplaza la persistencia real: sirve para arrancar el API sin base de
// datos y para tests deterministas.
package memoria

import (
	"context"
	"sync"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Usuarios es un repositorio de usuarios en memoria, seguro para concurrencia.
type Usuarios struct {
	mu    sync.RWMutex
	datos map[domain.ID]domain.Usuario
}

// NuevosUsuarios crea un repositorio vacío.
func NuevosUsuarios() *Usuarios {
	return &Usuarios{datos: make(map[domain.ID]domain.Usuario)}
}

// Cargar agrega o reemplaza usuarios por su ID.
func (u *Usuarios) Cargar(usuarios ...domain.Usuario) {
	u.mu.Lock()
	defer u.mu.Unlock()
	for _, usuario := range usuarios {
		u.datos[usuario.ID] = usuario
	}
}

// PorID devuelve el usuario o domain.ErrUsuarioNoEncontrado.
func (u *Usuarios) PorID(_ context.Context, id domain.ID) (domain.Usuario, error) {
	u.mu.RLock()
	defer u.mu.RUnlock()
	usuario, ok := u.datos[id]
	if !ok {
		return domain.Usuario{}, domain.ErrUsuarioNoEncontrado
	}
	return usuario, nil
}
