package api

import (
	"testing"
	"time"
)

func TestLimitadorPermiteHastaElMaximo(t *testing.T) {
	ahora := time.Unix(1_700_000_000, 0)
	limitador := NuevoLimitador(3, 5).ConReloj(func() time.Time { return ahora })

	for i := 0; i < 3; i++ {
		if permitido, _ := limitador.Permitir("ip"); !permitido {
			t.Fatalf("petición %d debía pasar", i+1)
		}
	}
	if permitido, espera := limitador.Permitir("ip"); permitido {
		t.Fatal("la cuarta petición debía bloquearse")
	} else if espera <= 0 {
		t.Errorf("espera = %v, se esperaba > 0", espera)
	}
}

func TestLimitadorBloqueoTrasExceso(t *testing.T) {
	ahora := time.Unix(1_700_000_000, 0)
	limitador := NuevoLimitador(2, 3).ConReloj(func() time.Time { return ahora })

	for i := 0; i < 3; i++ {
		limitador.Permitir("ip")
	}
	permitido, espera := limitador.Permitir("ip")
	if permitido {
		t.Fatal("debía quedar bloqueado")
	}
	if espera != time.Hour {
		t.Errorf("espera = %v, se esperaba 1h de bloqueo", espera)
	}

	ahora = ahora.Add(2 * time.Hour)
	if permitido, _ := limitador.Permitir("ip"); !permitido {
		t.Fatal("tras el bloqueo debía permitir de nuevo")
	}
}

func TestLimitadorReiniciaVentana(t *testing.T) {
	ahora := time.Unix(1_700_000_000, 0)
	limitador := NuevoLimitador(1, 10).ConReloj(func() time.Time { return ahora }).ConVentana(time.Minute, time.Hour)

	if permitido, _ := limitador.Permitir("ip"); !permitido {
		t.Fatal("primera debía pasar")
	}
	if permitido, _ := limitador.Permitir("ip"); permitido {
		t.Fatal("segunda debía bloquear en la ventana")
	}

	ahora = ahora.Add(2 * time.Minute)
	if permitido, _ := limitador.Permitir("ip"); !permitido {
		t.Fatal("nueva ventana debía permitir")
	}
}

func TestLimitadorClavesIndependientes(t *testing.T) {
	limitador := NuevoLimitador(1, 10)
	if permitido, _ := limitador.Permitir("ip-1"); !permitido {
		t.Fatal("ip-1 debía pasar")
	}
	if permitido, _ := limitador.Permitir("ip-2"); !permitido {
		t.Fatal("ip-2 debía pasar")
	}
}

func TestLimitadorPurgaRegistrosVencidos(t *testing.T) {
	ahora := time.Unix(1_700_000_000, 0)
	limitador := NuevoLimitador(1, 10).ConReloj(func() time.Time { return ahora }).ConVentana(time.Minute, time.Hour)
	limitador.purgaEn = 1

	limitador.Permitir("ip-1")
	ahora = ahora.Add(2 * time.Minute)
	limitador.Permitir("ip-2")

	if len(limitador.registros) != 1 {
		t.Errorf("registros = %d, se esperaba 1 tras purgar", len(limitador.registros))
	}
}
