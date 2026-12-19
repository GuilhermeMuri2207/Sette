import { describe, expect, it } from 'vitest'
import { contarTreinos, type Treino } from './saude'

const t = (data: string, tipo: string): Treino => ({ id: data + tipo, data, tipo, criado: 0 })

describe('meta do ano automática', () => {
  const treinos = [t('2026-12-30', 'academia'), t('2027-01-02', 'academia'), t('2027-01-03', 'futevolei'), t('2027-02-01', 'corrida')]
  it('conta só os tipos escolhidos e só no ano da meta', () => {
    expect(contarTreinos(treinos, ['academia', 'futevolei'], 2027)).toBe(2)
    expect(contarTreinos(treinos, ['academia'], 2026)).toBe(1)
    expect(contarTreinos(treinos, [], 2027)).toBe(0)
  })
})
