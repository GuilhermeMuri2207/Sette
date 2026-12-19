import { describe, expect, it } from 'vitest'
import { qtd, singular } from './formato'

describe('singular', () => {
  it.each([
    ['livros', 'livro'],
    ['treinos', 'treino'],
    ['sessões', 'sessão'],
    ['viagens', 'viagem'],
    ['vezes', 'vez'],
    ['reais', 'real'],
    ['lugares', 'lugar'],
    ['páginas', 'página'],
    ['km', 'km'],
    ['kg', 'kg'],
    ['mês', 'mês'],
    ['marcos', 'marco'],
  ])('%s → %s', (de, para) => expect(singular(de)).toBe(para))
})

describe('qtd', () => {
  it('usa singular só quando é 1', () => {
    expect(qtd(1, 'livros')).toBe('1 livro')
    expect(qtd(0, 'livros')).toBe('0 livros')
    expect(qtd(3, 'livros')).toBe('3 livros')
  })
})
