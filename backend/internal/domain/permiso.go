package domain

import "sort"

// Permiso es una acción autorizada sobre un recurso del sistema.
type Permiso string

const (
	PermisoSolicitudCrear        Permiso = "solicitud:crear"
	PermisoSolicitudVerPropias   Permiso = "solicitud:ver_propias"
	PermisoSolicitudVerTodas     Permiso = "solicitud:ver_todas"
	PermisoSolicitudAsignar      Permiso = "solicitud:asignar"
	PermisoSolicitudTransicionar Permiso = "solicitud:transicionar"
	PermisoPostulacionAceptar    Permiso = "postulacion:aceptar"
	PermisoPostulacionRechazar   Permiso = "postulacion:rechazar"
	PermisoEvaluacionGuardar     Permiso = "evaluacion:guardar"
	PermisoEvaluacionAprobar     Permiso = "evaluacion:aprobar"
	PermisoAuditoriaVer          Permiso = "auditoria:ver"
	PermisoMetricasVer           Permiso = "metricas:ver"
	PermisoUsuariosGestionar     Permiso = "usuarios:gestionar"
)

// TodosLosPermisos es la lista completa, usada por el rol admin.
var TodosLosPermisos = []Permiso{
	PermisoSolicitudCrear,
	PermisoSolicitudVerPropias,
	PermisoSolicitudVerTodas,
	PermisoSolicitudAsignar,
	PermisoSolicitudTransicionar,
	PermisoPostulacionAceptar,
	PermisoPostulacionRechazar,
	PermisoEvaluacionGuardar,
	PermisoEvaluacionAprobar,
	PermisoAuditoriaVer,
	PermisoMetricasVer,
	PermisoUsuariosGestionar,
}

// matrizPermisos define qué puede hacer cada rol (ERS §4).
var matrizPermisos = map[Rol][]Permiso{
	RolAnalista: {
		PermisoSolicitudCrear,
		PermisoSolicitudVerPropias,
		PermisoSolicitudAsignar,
		PermisoSolicitudTransicionar,
		PermisoPostulacionAceptar,
		PermisoPostulacionRechazar,
		PermisoMetricasVer,
	},
	RolEvaluador: {
		PermisoSolicitudVerPropias,
		PermisoSolicitudTransicionar,
		PermisoEvaluacionGuardar,
		PermisoEvaluacionAprobar,
	},
	RolJefatura: {
		PermisoSolicitudVerTodas,
		PermisoAuditoriaVer,
		PermisoMetricasVer,
	},
	RolAdmin: TodosLosPermisos,
}

// PermisosDe devuelve una copia ordenada de los permisos del rol.
func PermisosDe(rol Rol) []Permiso {
	base, ok := matrizPermisos[rol]
	if !ok {
		return []Permiso{}
	}
	copia := make([]Permiso, len(base))
	copy(copia, base)
	sort.Slice(copia, func(i, j int) bool { return copia[i] < copia[j] })
	return copia
}

// Puede indica si el rol tiene otorgado el permiso.
func Puede(rol Rol, permiso Permiso) bool {
	for _, otorgado := range matrizPermisos[rol] {
		if otorgado == permiso {
			return true
		}
	}
	return false
}
