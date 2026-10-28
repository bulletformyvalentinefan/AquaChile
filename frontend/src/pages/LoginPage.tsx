// Ingreso simple con usuarios ficticios (RF01).
import { EnConstruccion } from '../components/EnConstruccion';

// TODO: pantalla de ingreso para elegir o escribir un usuario de prueba y entrar
// con su rol (ver context/SesionContext.tsx). Sin sesión, redirigir aquí.
export function LoginPage() {
  return (
    <div className="min-h-screen grid place-items-center p-4">
      <div className="w-full max-w-md">
        <EnConstruccion titulo="Ingreso" />
      </div>
    </div>
  );
}
