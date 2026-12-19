import { afterEach, describe, expect, it, vi } from 'vitest'
import { curta, parse, segunda, semanaAtual, somaDias, ymd } from './datas'

afterEach(() => vi.useRealTimers())

describe('datas', () => {
  it('formata a data local sem pular pro dia seguinte (nada de UTC)', () => {
    expect(ymd(new Date(2026, 11, 18, 23, 30))).toBe('2026-12-18')
  })

  it('soma dias atravessando mês e ano', () => {
    expect(somaDias('2026-12-28', 7)).toBe('2027-01-04')
    expect(somaDias('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('acha a segunda-feira da semana, inclusive no domingo', () => {
    expect(ymd(segunda(parse('2026-12-18')))).toBe('2026-12-14') // sexta
    expect(ymd(segunda(parse('2026-12-20')))).toBe('2026-12-14') // domingo
    expect(ymd(segunda(parse('2026-12-21')))).toBe('2026-12-21') // segunda
  })

  it('semana atual usa o relógio', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 18, 10))
    expect(semanaAtual()).toBe('2026-12-14')
  })

  it('data curta em português', () => {
    expect(curta('2026-12-07')).toBe('7 dez')
  })
})
