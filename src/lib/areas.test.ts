import { describe, expect, it } from 'vitest'
import { AREAS_LEGADO, PALETA, areasDosDados, corLivre } from './areas'

describe('migração das áreas (v0.3)', () => {
  it('quem tem dados antigos ganha as 5 áreas originais, com o nome antigo como id', () => {
    const lista = areasDosDados(['Saroma', 'Finanças', 'Finanças'])
    expect(lista.map((a) => a.id)).toEqual(AREAS_LEGADO.map((a) => a.id))
    expect(lista.find((a) => a.id === 'Saroma')?.cor).toBe('#d9468f')
  })

  it('área desconhecida (import antigo) entra no fim com cor livre da paleta', () => {
    const lista = areasDosDados(['Trabalho', 'Academia'])
    const academia = lista.at(-1)!
    expect(academia).toMatchObject({ id: 'Academia', nome: 'Academia' })
    expect(PALETA).toContain(academia.cor)
    expect(lista.filter((a) => a.cor === academia.cor)).toHaveLength(1)
  })

  it('sem nenhuma área antiga não inventa as 5 originais', () => {
    expect(areasDosDados(['Estudos']).map((a) => a.id)).toEqual(['Estudos'])
  })

  it('ignora valores vazios', () => {
    expect(areasDosDados(['', ''])).toEqual([])
  })
})

describe('corLivre', () => {
  it('pega a primeira cor da paleta que ninguém usa', () => {
    expect(corLivre([{ id: 'x', nome: 'x', cor: PALETA[0] }])).toBe(PALETA[1])
  })
})
