package domain

import (
	"bytes"
	"fmt"
	"path/filepath"
	"strings"
)

// TamanoMaximoCV es el tope de un documento aceptado (5 MiB, ERS RF-PUB-01 y
// REQ-STO-02). Aplica a CV y descriptores; coincide con MAX_CV_BYTES del
// frontend.
const TamanoMaximoCV int64 = 5 * 1024 * 1024

var extensionesCV = map[string]bool{".pdf": true, ".doc": true, ".docx": true}

// ValidarCV valida nombre, tipo MIME declarado, tamaño y firma del archivo.
func ValidarCV(nombre, mime string, contenido []byte) error {
	return validarDocumento("CV", nombre, mime, contenido)
}

// ValidarDescriptor aplica las mismas reglas que el CV al descriptor del cargo.
func ValidarDescriptor(nombre, mime string, contenido []byte) error {
	return validarDocumento("descriptor", nombre, mime, contenido)
}

func validarDocumento(etiqueta, nombre, mime string, contenido []byte) error {
	nombre = strings.TrimSpace(nombre)
	if nombre == "" {
		return fmt.Errorf("el %s debe tener nombre de archivo", etiqueta)
	}

	extension := strings.ToLower(filepath.Ext(nombre))
	if !extensionesCV[extension] {
		return fmt.Errorf("extensión de %s no permitida: %q", etiqueta, extension)
	}

	if len(contenido) == 0 {
		return fmt.Errorf("el %s está vacío", etiqueta)
	}
	if int64(len(contenido)) > TamanoMaximoCV {
		return fmt.Errorf("el %s supera el máximo de %d bytes", etiqueta, TamanoMaximoCV)
	}
	if mime != "" && !mimeCompatible(extension, mime) {
		return fmt.Errorf("tipo MIME %q no compatible con %s", mime, extension)
	}
	if !firmaCompatible(extension, contenido) {
		return fmt.Errorf("el contenido no coincide con la extensión %s", extension)
	}
	return nil
}

// MimeDe devuelve el tipo MIME canónico de una extensión permitida.
func MimeDe(nombre string) string {
	switch strings.ToLower(filepath.Ext(nombre)) {
	case ".pdf":
		return "application/pdf"
	case ".doc":
		return "application/msword"
	case ".docx":
		return "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
	}
	return "application/octet-stream"
}

func mimeCompatible(extension, mime string) bool {
	limpio := strings.ToLower(strings.TrimSpace(strings.Split(mime, ";")[0]))
	switch extension {
	case ".pdf":
		return limpio == "application/pdf"
	case ".doc":
		return limpio == "application/msword" || limpio == "application/octet-stream"
	case ".docx":
		return limpio == "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
			limpio == "application/zip" ||
			limpio == "application/octet-stream"
	}
	return false
}

func firmaCompatible(extension string, contenido []byte) bool {
	switch extension {
	case ".pdf":
		return bytes.HasPrefix(contenido, []byte("%PDF"))
	case ".docx":
		return bytes.HasPrefix(contenido, []byte("PK\x03\x04"))
	case ".doc":
		return bytes.HasPrefix(contenido, []byte{0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1})
	}
	return false
}
