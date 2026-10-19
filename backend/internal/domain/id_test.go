package domain

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/google/uuid"
)

const idFixture = "8f14e45f-ceea-4e7b-9d0a-2b6c1f0d3a55"

func TestNewIDGeneratesUniqueV4(t *testing.T) {
	seen := make(map[string]struct{}, 1000)
	for i := 0; i < 1000; i++ {
		id := NewID()
		if id.IsNil() {
			t.Fatal("NewID() generó el UUID cero")
		}
		if got := uuid.UUID(id).Version(); got != 4 {
			t.Fatalf("versión = %d, se esperaba 4", got)
		}
		if _, exists := seen[id.String()]; exists {
			t.Fatalf("UUID duplicado: %s", id)
		}
		seen[id.String()] = struct{}{}
	}
}

func TestParseIDRoundTrip(t *testing.T) {
	id, err := ParseID(idFixture)
	if err != nil {
		t.Fatalf("ParseID() error inesperado: %v", err)
	}
	if got := id.String(); got != idFixture {
		t.Errorf("String() = %q, se esperaba %q", got, idFixture)
	}
}

func TestParseIDRejectsInvalidValues(t *testing.T) {
	values := []string{"", "123", "no-es-uuid", "8f14e45f-ceea-4e7b-9d0a", strings.Repeat("z", 36)}
	for _, value := range values {
		if _, err := ParseID(value); err == nil {
			t.Errorf("ParseID(%q) debía fallar", value)
		}
	}
}

func TestIDJSONRoundTrip(t *testing.T) {
	id, err := ParseID(idFixture)
	if err != nil {
		t.Fatalf("ParseID() error inesperado: %v", err)
	}

	encoded, err := json.Marshal(id)
	if err != nil {
		t.Fatalf("Marshal() error inesperado: %v", err)
	}
	if got, want := string(encoded), `"`+idFixture+`"`; got != want {
		t.Errorf("Marshal() = %s, se esperaba %s", got, want)
	}

	var decoded ID
	if err := json.Unmarshal(encoded, &decoded); err != nil {
		t.Fatalf("Unmarshal() error inesperado: %v", err)
	}
	if decoded != id {
		t.Errorf("Unmarshal() = %s, se esperaba %s", decoded, id)
	}
}

func TestIDUnmarshalJSONRejectsNumber(t *testing.T) {
	var id ID
	if err := json.Unmarshal([]byte("123"), &id); err == nil {
		t.Fatal("UnmarshalJSON() debía rechazar un número")
	}
}

func TestIDTextRoundTrip(t *testing.T) {
	id, err := ParseID(idFixture)
	if err != nil {
		t.Fatalf("ParseID() error inesperado: %v", err)
	}

	text, err := id.MarshalText()
	if err != nil {
		t.Fatalf("MarshalText() error inesperado: %v", err)
	}
	if string(text) != idFixture {
		t.Errorf("MarshalText() = %q, se esperaba %q", text, idFixture)
	}

	var decoded ID
	if err := decoded.UnmarshalText(text); err != nil {
		t.Fatalf("UnmarshalText() error inesperado: %v", err)
	}
	if decoded != id {
		t.Errorf("UnmarshalText() = %s, se esperaba %s", decoded, id)
	}
}

func TestIDValueAndScan(t *testing.T) {
	id, err := ParseID(idFixture)
	if err != nil {
		t.Fatalf("ParseID() error inesperado: %v", err)
	}

	value, err := id.Value()
	if err != nil {
		t.Fatalf("Value() error inesperado: %v", err)
	}
	if value != idFixture {
		t.Errorf("Value() = %v, se esperaba %q", value, idFixture)
	}

	var fromString ID
	if err := fromString.Scan(idFixture); err != nil {
		t.Fatalf("Scan(string) error inesperado: %v", err)
	}
	if fromString != id {
		t.Errorf("Scan(string) = %s, se esperaba %s", fromString, id)
	}

	var fromBytes ID
	if err := fromBytes.Scan([]byte(idFixture)); err != nil {
		t.Fatalf("Scan([]byte) error inesperado: %v", err)
	}
	if fromBytes != id {
		t.Errorf("Scan([]byte) = %s, se esperaba %s", fromBytes, id)
	}

	var fromNil ID
	if err := fromNil.Scan(nil); err != nil {
		t.Fatalf("Scan(nil) error inesperado: %v", err)
	}
	if !fromNil.IsNil() {
		t.Errorf("Scan(nil) = %s, se esperaba NilID", fromNil)
	}

	var invalid ID
	if err := invalid.Scan(42); err == nil {
		t.Fatal("Scan(int) debía fallar")
	}
}

func TestNilIDValueIsNull(t *testing.T) {
	value, err := NilID.Value()
	if err != nil {
		t.Fatalf("Value() error inesperado: %v", err)
	}
	if value != nil {
		t.Errorf("Value() = %v, se esperaba nil", value)
	}
}
