package memoria

import (
	"context"
	"sync"
	"testing"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

func postulacionDemo(clave string) domain.PostulacionPublica {
	return domain.PostulacionPublica{
		NombreCompleto: "Ana Pérez",
		CorreoHash:     "hash-correo",
		IPHash:         "hash-ip",
		CargoInteres:   "Operario",
		FamiliaCargo:   "OPERATIVO",
		Estado:         domain.PostulacionPendiente,
		IdempotencyKey: clave,
	}
}

func TestPostulacionesCrearAsignaID(t *testing.T) {
	repo := NuevasPostulaciones()
	guardada, err := repo.Crear(context.Background(), postulacionDemo(""))
	if err != nil {
		t.Fatalf("Crear error inesperado: %v", err)
	}
	if guardada.ID.IsNil() {
		t.Fatal("Crear no asignó ID")
	}
	if repo.Total() != 1 {
		t.Fatalf("Total = %d, se esperaba 1", repo.Total())
	}
}

func TestPostulacionesIdempotencia(t *testing.T) {
	repo := NuevasPostulaciones()
	primera, _ := repo.Crear(context.Background(), postulacionDemo("clave-1"))
	segunda, _ := repo.Crear(context.Background(), postulacionDemo("clave-1"))

	if primera.ID != segunda.ID {
		t.Errorf("idempotencia rota: %s != %s", primera.ID, segunda.ID)
	}
	if repo.Total() != 1 {
		t.Errorf("Total = %d, se esperaba 1", repo.Total())
	}

	encontrada, ok := repo.PorIdempotencyKey(context.Background(), "clave-1")
	if !ok || encontrada.ID != primera.ID {
		t.Errorf("PorIdempotencyKey = (%s, %v)", encontrada.ID, ok)
	}
}

func TestPostulacionesClaveInexistente(t *testing.T) {
	repo := NuevasPostulaciones()
	if _, ok := repo.PorIdempotencyKey(context.Background(), "nada"); ok {
		t.Error("PorIdempotencyKey encontró algo inexistente")
	}
}

func TestPostulacionesConcurrente(t *testing.T) {
	repo := NuevasPostulaciones()
	var wg sync.WaitGroup
	for i := 0; i < 20; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, _ = repo.Crear(context.Background(), postulacionDemo("misma-clave"))
		}()
	}
	wg.Wait()
	if repo.Total() != 1 {
		t.Errorf("Total = %d, se esperaba 1 por idempotencia", repo.Total())
	}
}
