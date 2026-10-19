package domain

import (
	"bytes"
	"strings"
	"testing"
)

func pdfValido() []byte {
	return append([]byte("%PDF-1.7\n"), []byte(strings.Repeat("x", 64))...)
}

func TestValidarCVPDF(t *testing.T) {
	if err := ValidarCV("cv.pdf", "application/pdf", pdfValido()); err != nil {
		t.Fatalf("ValidarCV PDF falló: %v", err)
	}
}

func TestValidarCVDOCX(t *testing.T) {
	contenido := append([]byte("PK\x03\x04"), []byte(strings.Repeat("y", 32))...)
	mime := "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
	if err := ValidarCV("cv.docx", mime, contenido); err != nil {
		t.Fatalf("ValidarCV DOCX falló: %v", err)
	}
}

func TestValidarCVRechazos(t *testing.T) {
	docx := append([]byte("PK\x03\x04"), []byte(strings.Repeat("y", 16))...)
	casos := []struct {
		nombre    string
		archivo   string
		mime      string
		contenido []byte
	}{
		{"sin nombre", "", "application/pdf", pdfValido()},
		{"extensión no permitida", "cv.exe", "application/pdf", pdfValido()},
		{"vacío", "cv.pdf", "application/pdf", nil},
		{"mime errado", "cv.pdf", "image/png", pdfValido()},
		{"firma errada", "cv.pdf", "application/pdf", docx},
		{"docx con firma pdf", "cv.docx", "application/octet-stream", pdfValido()},
	}
	for _, caso := range casos {
		t.Run(caso.nombre, func(t *testing.T) {
			if err := ValidarCV(caso.archivo, caso.mime, caso.contenido); err == nil {
				t.Fatalf("ValidarCV(%q) debía fallar", caso.nombre)
			}
		})
	}
}

func TestValidarCVExcedeMaximo(t *testing.T) {
	grande := append(pdfValido(), bytes.Repeat([]byte("x"), int(TamanoMaximoCV))...)
	if err := ValidarCV("cv.pdf", "application/pdf", grande); err == nil {
		t.Fatal("ValidarCV debía rechazar un archivo sobre el máximo")
	}
}

func TestValidarCVMimeVacioAceptaFirma(t *testing.T) {
	if err := ValidarCV("cv.pdf", "", pdfValido()); err != nil {
		t.Fatalf("ValidarCV sin MIME declarado falló: %v", err)
	}
}
