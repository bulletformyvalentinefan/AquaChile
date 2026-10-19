import { serializarCSV } from '../lib/csv'

describe('CSV seguro', () => {
  it('preserva delimitadores, comillas, saltos y celdas vacias', () => {
    expect(serializarCSV([['ID', 'Texto'], ['1', 'a;"b"\r\nc\nd'], ['', 'fin']]))
      .toBe('"ID";"Texto"\r\n"1";"a;""b""\r\nc\nd"\r\n"";"fin"')
    expect(serializarCSV([])).toBe('')
  })

  it('neutraliza formulas incluso tras whitespace y controles iniciales', () => {
    for (const prefix of ['', ' ', '\t', '\r\n', '\u0000', '\u001f', '\u007f', '\u0085', '\u00a0', '\ufeff', ' \t\u0001']) {
      for (const formula of ['=SUM(A1)', '+1', '-1', '@cmd']) {
        expect(serializarCSV([[prefix + formula]])).toBe(`"'${prefix}${formula}"`)
      }
    }
    expect(serializarCSV([['correo@demo.cl', 'texto =1', '123']])).toBe('"correo@demo.cl";"texto =1";"123"')
  })
})
