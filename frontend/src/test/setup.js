// Importar TODOS los módulos del alcance evita ocultar archivos sin ejecutar.
import '../lib/logic'
import '../lib/ids'
import '../lib/api-client'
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
