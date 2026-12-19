import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Gasto, Meta } from './dados'
import { SAUDE_PADRAO, type Ficha, type Peso, type Treino } from './saude'
import { calcularRetro, listarPeriodos, periodoDe, periodoDoAviso } from './retro'

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 18, 10)) })
afterEach(() => vi.useRealTimers())

// Novembro de 2026 montado à mão: 5 semanas, 4 metas cada (2 de "a1", 2 de "a2")
const plano: Record<string, boolean[]> = {
  '2026-11-02': [true, true, true, false], // 75% → boa
  '2026-11-09': [true, true, true, true], // 100% → boa
  '2026-11-16': [true, false, false, false], // 25% → ruim
  '2026-11-23': [true, true, true, false], // boa
  '2026-11-30': [true, true, false, true], // boa (a segunda cai em novembro)
}
let id = 0
const meta = (semana: string, area: string, feito: boolean, extra: Partial<Meta> = {}): Meta =>
  ({ id: String(id++), semana, area, texto: 'Meta ' + id, feito, obs: '', origem: '', criado: id, ...extra })

const metas: Meta[] = Object.entries(plano).flatMap(([w, fs]) => fs.map((f, i) => meta(w, i < 2 ? 'a1' : 'a2', f)))
// A mesma meta voltou como pendente duas vezes (maiúsculas/espaços não importam)
metas[10] = { ...metas[10], texto: 'Ler 40 páginas', origem: 'pendente' }
metas[15] = { ...metas[15], texto: 'ler 40 páginas ', origem: 'pendente' }
// Outubro com 50%, pra comparação
for (let i = 0; i < 6; i++) metas.push(meta('2026-10-12', 'a1', i < 3))

const ficha: Ficha = { id: 'fA', nome: 'Treino A', ordem: 1, exercicios: [{ id: 'sup', nome: 'Supino', series: 4, reps: '10' }] }
const treinos: Treino[] = [
  { id: 't1', data: '2026-11-03', tipo: 'academia', fichaId: 'fA', cargas: { sup: 30 }, criado: 1 },
  { id: 't2', data: '2026-11-10', tipo: 'academia', fichaId: 'fA', cargas: { sup: 32 }, criado: 2 },
  { id: 't3', data: '2026-11-24', tipo: 'academia', fichaId: 'fA', cargas: { sup: 35 }, criado: 3 },
  { id: 't4', data: '2026-11-25', tipo: 'futevolei', criado: 4 },
  { id: 't5', data: '2026-12-01', tipo: 'academia', fichaId: 'fA', cargas: { sup: 50 }, criado: 5 }, // dezembro: fora
]
const pesos: Peso[] = [{ id: 'p1', data: '2026-11-05', kg: 84, criado: 1 }, { id: 'p2', data: '2026-11-28', kg: 82.5, criado: 2 }]
const gastos: Gasto[] = [
  { id: 'g1', semana: '2026-11-02', valor: 100, desc: '', criado: 1 },
  { id: 'g2', semana: '2026-11-02', valor: 50, desc: '', criado: 2 },
  { id: 'g3', semana: '2026-11-09', valor: 250, desc: '', criado: 3 },
]
const fontes = {
  metas, treinos, pesos, gastos, fichas: [ficha], saude: SAUDE_PADRAO, limiteSemana: 200, gastoAtivo: true,
  areas: (a: string) => ({ id: a, nome: a === 'a1' ? 'Trabalho' : 'Casa', cor: '#000' }),
}

describe('retrospectiva de novembro', () => {
  const r = calcularRetro('2026-11', fontes)!

  it('conta semanas boas, sequência e metas', () => {
    expect(r.periodo).toMatchObject({ tipo: 'mes', rotulo: 'novembro', completo: true })
    expect(r.semanas).toMatchObject({ total: 5, boas: 4, seq: 2, feitas: 14, metas: 20, pct: 70 })
    expect(r.semanas.grade).toEqual([true, true, false, true, true])
  })

  it('compara com outubro', () => {
    expect(r.semanas.deltaPct).toBe(20)
  })

  it('ordena as áreas da mais forte pra mais fraca', () => {
    expect(r.areas.map((a) => [a.nome, a.pct])).toEqual([['Trabalho', 90], ['Casa', 50]])
  })

  it('acha a meta teimosa', () => {
    expect(r.teimosa).toEqual({ texto: 'Ler 40 páginas', vezes: 2 })
  })

  it('resume a saúde só com o que é do mês', () => {
    expect(r.saude?.treinos).toBe(4)
    expect(r.saude?.porTipo.map((t) => [t.nome, t.n])).toEqual([['Academia', 3], ['Futevôlei', 1]])
    expect(r.saude?.exercicio).toEqual({ nome: 'Supino', de: 30, para: 35 })
    expect(r.saude?.peso).toEqual({ de: 84, para: 82.5 })
  })

  it('conta semanas de gasto livre dentro do limite', () => {
    expect(r.gasto).toEqual({ comGasto: 2, noLimite: 1 })
  })
})

describe('casos de borda', () => {
  it('período sem metas não tem retrospectiva', () => {
    expect(calcularRetro('2025-03', fontes)).toBeNull()
  })

  it('sem gasto livre ligado, não mostra gasto', () => {
    expect(calcularRetro('2026-11', { ...fontes, gastoAtivo: false })!.gasto).toBeNull()
  })

  it('o ano em andamento é prévia; fecha em 31/dez', () => {
    expect(periodoDe('2026').completo).toBe(false)
    expect(periodoDe('2026', '2026-12-31').completo).toBe(true)
    expect(periodoDe('2026-12').completo).toBe(false)
  })

  it('lista anos primeiro e depois os meses, do mais recente pro mais antigo', () => {
    expect(listarPeriodos(metas).map((p) => p.id)).toEqual(['2026', '2026-11', '2026-10'])
  })
})

describe('quando o aviso aparece na Semana', () => {
  it.each([
    [new Date(2026, 11, 31), '2026'],
    [new Date(2027, 0, 5), '2026'],
    [new Date(2027, 0, 9), null],
    [new Date(2026, 11, 3), '2026-11'],
    [new Date(2026, 11, 18), null],
    [new Date(2027, 1, 2), '2027-01'],
  ])('%s → %s', (d, esperado) => expect(periodoDoAviso(d)).toBe(esperado))
})
