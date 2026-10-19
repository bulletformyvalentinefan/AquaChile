package domain

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"strings"
)

// ErrSecretoPIIRequerido indica que falta el secreto para hashear PII.
var ErrSecretoPIIRequerido = errors.New("secreto de PII requerido")

// HashPII devuelve HMAC-SHA256 en hex de un dato personal (correo o IP).
// El hashing se reserva a PII: nunca se aplica a IDs de negocio.
func HashPII(valor, secreto string) (string, error) {
	if strings.TrimSpace(secreto) == "" {
		return "", ErrSecretoPIIRequerido
	}
	normalizado := strings.ToLower(strings.TrimSpace(valor))
	mac := hmac.New(sha256.New, []byte(secreto))
	mac.Write([]byte(normalizado))
	return hex.EncodeToString(mac.Sum(nil)), nil
}
