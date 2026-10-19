package domain

import "testing"

func TestPermisosDeAdministradorIncluyeTodo(t *testing.T) {
	permisos := PermisosDe(RolAdmin)
	if len(permisos) != len(TodosLosPermisos) {
		t.Fatalf("admin tiene %d permisos, se esperaban %d", len(permisos), len(TodosLosPermisos))
	}
	for _, permiso := range TodosLosPermisos {
		if !Puede(RolAdmin, permiso) {
			t.Errorf("admin debería poder %q", permiso)
		}
	}
}

func TestPermisosDeRolDesconocido(t *testing.T) {
	if permisos := PermisosDe(Rol("fantasma")); len(permisos) != 0 {
		t.Errorf("rol desconocido devolvió %d permisos, se esperaba 0", len(permisos))
	}
}

func TestPermisosDeDevuelveCopiaOrdenada(t *testing.T) {
	permisos := PermisosDe(RolAnalista)
	for i := 1; i < len(permisos); i++ {
		if permisos[i-1] > permisos[i] {
			t.Fatalf("permisos no ordenados: %q > %q", permisos[i-1], permisos[i])
		}
	}
	permisos[0] = "mutado"
	if PermisosDe(RolAnalista)[0] == "mutado" {
		t.Error("PermisosDe expuso la matriz interna")
	}
}

func TestPuedeLimitaRoles(t *testing.T) {
	casos := []struct {
		rol      Rol
		permiso  Permiso
		esperado bool
	}{
		{RolAnalista, PermisoSolicitudCrear, true},
		{RolAnalista, PermisoUsuariosGestionar, false},
		{RolEvaluador, PermisoEvaluacionAprobar, true},
		{RolEvaluador, PermisoSolicitudCrear, false},
		{RolJefatura, PermisoAuditoriaVer, true},
		{RolJefatura, PermisoEvaluacionGuardar, false},
		{RolAdmin, PermisoUsuariosGestionar, true},
	}
	for _, caso := range casos {
		if obtenido := Puede(caso.rol, caso.permiso); obtenido != caso.esperado {
			t.Errorf("Puede(%q, %q) = %v, se esperaba %v", caso.rol, caso.permiso, obtenido, caso.esperado)
		}
	}
}
