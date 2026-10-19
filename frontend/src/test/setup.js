// Importar TODOS los módulos del alcance evita ocultar archivos sin ejecutar.
import '../lib/logic'
import '../lib/ids'
import '../lib/api-client'
import '../lib/api-demo'
import '../lib/backend'
import '../lib/acciones'
import '../lib/estado'
import '../lib/permisos'
import '../lib/sesion'
import '../lib/useCarga'
import '../lib/ui'
import '../components/charts'
import '../components/ui'
import '../components/Toast'
import '../components/useToast'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

// Un test unitario no puede tocar Supabase ni otro servicio por accidente.
beforeEach(() => {
  spyOn(globalThis, 'fetch').and.callFake(() => {
    throw new Error('Red bloqueada en tests: inyecta un cliente simulado.')
  })
})
