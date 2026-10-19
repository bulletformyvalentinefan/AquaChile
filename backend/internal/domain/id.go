// Package domain contiene los tipos y reglas de negocio compartidas por el API.
package domain

import (
	"database/sql/driver"
	"encoding/json"
	"fmt"

	"github.com/google/uuid"
)

// ID es el identificador único de una entidad de negocio. Se serializa como
// string UUID y nunca se convierte a entero ni se hashea.
type ID uuid.UUID

// NilID es el UUID cero.
var NilID = ID(uuid.Nil)

// NewID genera un UUID v4 nuevo.
func NewID() ID {
	return ID(uuid.New())
}

// ParseID valida y convierte un string en ID.
func ParseID(raw string) (ID, error) {
	parsed, err := uuid.Parse(raw)
	if err != nil {
		return NilID, fmt.Errorf("id inválido: %w", err)
	}
	return ID(parsed), nil
}

// String devuelve la representación canónica del UUID.
func (id ID) String() string {
	return uuid.UUID(id).String()
}

// IsNil indica si el ID es el UUID cero.
func (id ID) IsNil() bool {
	return uuid.UUID(id) == uuid.Nil
}

// MarshalJSON serializa el ID como string.
func (id ID) MarshalJSON() ([]byte, error) {
	return json.Marshal(id.String())
}

// UnmarshalJSON acepta solo un string con UUID válido.
func (id *ID) UnmarshalJSON(data []byte) error {
	var raw string
	if err := json.Unmarshal(data, &raw); err != nil {
		return fmt.Errorf("id debe ser un string UUID: %w", err)
	}
	parsed, err := ParseID(raw)
	if err != nil {
		return err
	}
	*id = parsed
	return nil
}

// MarshalText permite usar ID en query strings y logs.
func (id ID) MarshalText() ([]byte, error) {
	return []byte(id.String()), nil
}

// UnmarshalText parsea un UUID desde texto.
func (id *ID) UnmarshalText(text []byte) error {
	parsed, err := ParseID(string(text))
	if err != nil {
		return err
	}
	*id = parsed
	return nil
}

// Value implementa driver.Valuer para Postgres.
func (id ID) Value() (driver.Value, error) {
	if id.IsNil() {
		return nil, nil
	}
	return id.String(), nil
}

// Scan implementa sql.Scanner para Postgres.
func (id *ID) Scan(src any) error {
	switch value := src.(type) {
	case nil:
		*id = NilID
		return nil
	case string:
		parsed, err := ParseID(value)
		if err != nil {
			return err
		}
		*id = parsed
		return nil
	case []byte:
		parsed, err := ParseID(string(value))
		if err != nil {
			return err
		}
		*id = parsed
		return nil
	default:
		return fmt.Errorf("no se puede escanear %T como UUID", src)
	}
}
