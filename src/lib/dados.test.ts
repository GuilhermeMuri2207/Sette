import { describe, expect, it } from 'vitest'
import { brl, brlc, chave, lerNumero } from './dados'

const sp = (s: string) => s.replace(/\s/g, ' ')

describe('lerNumero', () => {
  it.each([
    ['1500', 1500],
    ['1500.5', 1500.5],
    ['1500,5', 1500.5],
    ['1.500,50', 1500.5],
    ['R$ 1.500,50', 1500.5],
    ['82,4 kg', 82.4],
    [' 72 ', 72],
  ])('"%s" vira %s', (txt, n) => {
    expect(lerNumero(txt)).toBe(n)
  })

  it('texto sem número dá NaN (o formulário recusa)', () => {
    expect(lerNumero('abc')).toBeNaN()
  })
})

describe('dinheiro', () => {
  it('brl arredonda pro real', () => {
    expect(sp(brl(1500.5))).toBe('R$ 1.501')
  })
  it('brlc só mostra centavos quando existem', () => {
    expect(sp(brlc(6000))).toBe('R$ 6.000')
    expect(sp(brlc(1500.5))).toBe('R$ 1.500,50')
    expect(sp(brlc(0.1 + 0.2))).toBe('R$ 0,30')
  })
})

describe('chave', () => {
  it('ignora maiúsculas e espaços nas pontas, mas separa por área', () => {
    expect(chave('a1', '  Pagar o Cartão ')).toBe(chave('a1', 'pagar o cartão'))
    expect(chave('a1', 'x')).not.toBe(chave('a2', 'x'))
  })
})
