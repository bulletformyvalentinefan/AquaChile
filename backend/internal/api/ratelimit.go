package api

import (
	"sync"
	"time"
)

// Limitador aplica un límite por clave (IP) con ventana fija y bloqueo
// temporal. Es intencionalmente simple: un solo proceso, sin persistencia.
type Limitador struct {
	mu          sync.Mutex
	ventana     time.Duration
	maximo      int
	bloqueoTras int
	bloqueo     time.Duration
	ahora       func() time.Time
	registros   map[string]*registroLimite
	purgaEn     int
}

type registroLimite struct {
	inicioVentana  time.Time
	cuenta         int
	bloqueadoHasta time.Time
}

// NuevoLimitador construye el limitador con ventana y bloqueo de una hora.
func NuevoLimitador(maximo, bloqueoTras int) *Limitador {
	if maximo < 1 {
		maximo = 1
	}
	if bloqueoTras < maximo {
		bloqueoTras = maximo
	}
	return &Limitador{
		ventana:     time.Hour,
		maximo:      maximo,
		bloqueoTras: bloqueoTras,
		bloqueo:     time.Hour,
		ahora:       time.Now,
		registros:   make(map[string]*registroLimite),
		purgaEn:     4096,
	}
}

// ConReloj reemplaza la fuente de tiempo (pruebas deterministas).
func (l *Limitador) ConReloj(ahora func() time.Time) *Limitador {
	l.ahora = ahora
	return l
}

// ConVentana ajusta la ventana y el bloqueo.
func (l *Limitador) ConVentana(ventana, bloqueo time.Duration) *Limitador {
	l.ventana = ventana
	l.bloqueo = bloqueo
	return l
}

// Permitir indica si la petición de la clave puede pasar. Si no, devuelve el
// tiempo sugerido de espera.
func (l *Limitador) Permitir(clave string) (bool, time.Duration) {
	l.mu.Lock()
	defer l.mu.Unlock()

	ahora := l.ahora()
	l.purgar(ahora)

	registro := l.registros[clave]
	if registro == nil {
		registro = &registroLimite{inicioVentana: ahora}
		l.registros[clave] = registro
	}

	if ahora.Before(registro.bloqueadoHasta) {
		return false, registro.bloqueadoHasta.Sub(ahora)
	}

	if ahora.Sub(registro.inicioVentana) >= l.ventana {
		registro.inicioVentana = ahora
		registro.cuenta = 0
	}
	registro.cuenta++

	if registro.cuenta > l.bloqueoTras {
		registro.bloqueadoHasta = ahora.Add(l.bloqueo)
		return false, l.bloqueo
	}
	if registro.cuenta > l.maximo {
		return false, l.ventana - ahora.Sub(registro.inicioVentana)
	}
	return true, 0
}

// purgar elimina registros vencidos para acotar la memoria.
func (l *Limitador) purgar(ahora time.Time) {
	if len(l.registros) < l.purgaEn {
		return
	}
	for clave, registro := range l.registros {
		vencido := ahora.Sub(registro.inicioVentana) >= l.ventana && ahora.After(registro.bloqueadoHasta)
		if vencido {
			delete(l.registros, clave)
		}
	}
}
