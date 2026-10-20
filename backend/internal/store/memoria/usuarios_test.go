package memoria

import (
	"context"
	"errors"
	"sync"
	"testing"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

func usuarioDemo(rol domain.Rol) domain.Usuario {
	return domain.Usuario{
		ID:     domain.NewID(),
		Email:  "demo@aquachile.cl",
		Nombre: "Demo",
		Rol:    rol,
		Activo: true,
	}
}

func TestUsuariosPorID(t *testing.T) {
	repo := NuevosUsuarios()
	usuario := usuarioDemo(domain.RolAnalista)
	repo.Cargar(usuario)

	obtenido, err := repo.PorID(context.Background(), usuario.ID)
	if err != nil {
		t.Fatalf("PorID error inesperado: %v", err)
	}
	if obtenido != usuario {
		t.Errorf("usuario = %+v, se esperaba %+v", obtenido, usuario)
	}
}

func TestUsuariosNoEncontrado(t *testing.T) {
	repo := NuevosUsuarios()
	if _, err := repo.PorID(context.Background(), domain.NewID()); !errors.Is(err, domain.ErrUsuarioNoEncontrado) {
		t.Fatalf("err = %v, se esperaba ErrUsuarioNoEncontrado", err)
	}
}

func TestUsuariosCargarReemplaza(t *testing.T) {
	repo := NuevosUsuarios()
	usuario := usuarioDemo(domain.RolAnalista)
	repo.Cargar(usuario)

	usuario.Rol = domain.RolAdmin
	repo.Cargar(usuario)

	obtenido, err := repo.PorID(context.Background(), usuario.ID)
	if err != nil {
		t.Fatalf("PorID error inesperado: %v", err)
	}
	if obtenido.Rol != domain.RolAdmin {
		t.Errorf("Rol = %q, se esperaba admin", obtenido.Rol)
	}
}

func TestUsuariosConcurrente(t *testing.T) {
	repo := NuevosUsuarios()
	usuario := usuarioDemo(domain.RolEvaluador)

	var wg sync.WaitGroup
	for i := 0; i < 20; i++ {
		wg.Add(2)
		go func() {
			defer wg.Done()
			repo.Cargar(usuario)
		}()
		go func() {
			defer wg.Done()
			_, _ = repo.PorID(context.Background(), usuario.ID)
		}()
	}
	wg.Wait()

	if _, err := repo.PorID(context.Background(), usuario.ID); err != nil {
		t.Fatalf("PorID tras concurrencia: %v", err)
	}
}
