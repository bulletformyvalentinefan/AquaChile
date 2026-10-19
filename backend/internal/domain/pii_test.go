package domain

import (
	"errors"
	"testing"
)

func TestHashPIIDeterminista(t *testing.T) {
	primero, err := HashPII("Ana@Demo.CL", "secreto")
	if err != nil {
		t.Fatalf("HashPII error inesperado: %v", err)
	}
	segundo, err := HashPII(" ana@demo.cl ", "secreto")
	if err != nil {
		t.Fatalf("HashPII error inesperado: %v", err)
	}
	if primero != segundo {
		t.Errorf("el hash no normaliza: %q vs %q", primero, segundo)
	}
	if len(primero) != 64 {
		t.Errorf("largo del hash = %d, se esperaban 64 (hex de sha256)", len(primero))
	}
}

func TestHashPIICambiaConSecreto(t *testing.T) {
	uno, _ := HashPII("ana@demo.cl", "secreto-1")
	dos, _ := HashPII("ana@demo.cl", "secreto-2")
	if uno == dos {
		t.Error("dos secretos distintos produjeron el mismo hash")
	}
}

func TestHashPIISinSecreto(t *testing.T) {
	if _, err := HashPII("ana@demo.cl", "   "); !errors.Is(err, ErrSecretoPIIRequerido) {
		t.Fatalf("err = %v, se esperaba ErrSecretoPIIRequerido", err)
	}
}
