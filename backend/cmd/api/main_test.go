package main

import (
	"testing"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/config"
)

func TestNewLogger(t *testing.T) {
	for _, env := range []string{config.EnvDevelopment, config.EnvTest, config.EnvProduction} {
		if logger := newLogger(env); logger == nil {
			t.Fatalf("newLogger(%q) devolvió nil", env)
		}
	}
}
