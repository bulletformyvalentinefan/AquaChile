package domain

import (
	"bytes"
	"fmt"
	"path/filepath"
	"strings"
)

// TamanoMaximoCV es el tope del archivo de CV aceptado (10 MiB).
const TamanoMaximoCV int64 = 10 * 1024 * 1024

var extensionesCV = map[string]bool{".pdf": true, ".doc": true, ".docx": true}

// ValidarCV valida nombre, tipo MIME declarado, tamaño y firma del archivo.
func ValidarCV(nombre, mime string, contenido []byte) error {
	nombre = strings.TrimSpace(nombre)
	if nombre == "" {
		return fmt.Errorf("el CV debe tener nombre de archivo")
	}

	extension := strings.ToLower(filepath.Ext(nombre))
	if !extensionesCV[extension] {
		return fmt.Errorf("extensión de CV no permitida: %q", extension)
	}

	if len(contenido) == 0 {
		return fmt.Errorf("el CV está vacío")
	}
	if int64(len(contenido)) > TamanoMaximoCV {
		return fmt.Errorf("el CV supera el máximo de %d bytes", TamanoMaximoCV)
	}
	if mime != "" && !mimeCompatible(extension, mime) {
		return fmt.Errorf("tipo MIME %q no compatible con %s", mime, extension)
	}
	if !firmaCompatible(extension, contenido) {
		return fmt.Errorf("el contenido no coincide con la extensión %s", extension)
	}
	return nil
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
