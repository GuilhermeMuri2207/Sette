import { chave, type Gasto, type Meta } from './dados'
import { semanaAtual, somaDias, ymd } from './datas'
import type { AreaCfg } from './areas'
import type { Ficha, Peso, SaudeCfg, Treino } from './saude'

export const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const BOA = 0.7

export interface Periodo {
  tipo: 'mes' | 'ano'
  id: string // "2026-11" ou "2026"
  rotulo: string // "novembro" ou "2026"
  inicio: string // AAAA-MM-DD
  fim: string // AAAA-MM-DD
  completo: boolean // false = ainda rolando (prévia)
}

export function periodoDe(id: string, hoje = ymd(new Date())): Periodo {
  if (id.length === 4) {
    const fim = `${id}-12-31`
    // O ano é considerado fechado a partir de 31/dez
    return { tipo: 'ano', id, rotulo: id, inicio: `${id}-01-01`, fim, completo: hoje >= fim }
  }
  const [a, m] = id.split('-').map(Number)
  const ultimo = new Date(a, m, 0).getDate()
  const fim = `${id}-${String(ultimo).padStart(2, '0')}`
  return { tipo: 'mes', id, rotulo: MESES_LONGOS[m - 1], inicio: `${id}-01`, fim, completo: hoje > fim }
}

/** Uma semana entra no período do mês/ano em que cai a segunda-feira dela. */
const semanaNo = (semana: string, p: Periodo) => semana >= p.inicio && semana <= p.fim

/** Períodos com pelo menos uma meta, do mais recente pro mais antigo (anos primeiro). */
export function listarPeriodos(metas: Meta[], hoje = ymd(new Date())): Periodo[] {
  const meses = new Set(metas.map((m) => m.semana.slice(0, 7)))
  const anos = new Set(metas.map((m) => m.semana.slice(0, 4)))
  const p = [...anos].sort().reverse().map((a) => periodoDe(a, hoje))
  return [...p, ...[...meses].sort().reverse().map((m) => periodoDe(m, hoje))].filter((x) => x.inicio <= hoje)
}

/** O que o aviso da Semana oferece: o ano em 31/dez–7/jan; o mês anterior nos 7 primeiros dias. */
export function periodoDoAviso(hoje = new Date()): string | null {
  const d = hoje.getDate(), m = hoje.getMonth(), a = hoje.getFullYear()
  if (m === 11 && d === 31) return String(a)
  if (m === 0 && d <= 7) return String(a - 1)
  if (d <= 7) return `${a}-${String(m).padStart(2, '0')}`
  return null
}

export interface RetroDados {
  periodo: Periodo
  semanas: { total: number; boas: number; seq: number; grade: boolean[]; feitas: number; metas: number; pct: number; deltaPct: number | null }
  areas: { nome: string; cor: string; pct: number; n: number }[]
  teimosa: { texto: string; vezes: number } | null
  saude: { treinos: number; porTipo: { nome: string; cor: string; n: number }[]; exercicio: { nome: string; de: number; para: number } | null; peso: { de: number; para: number } | null } | null
  gasto: { noLimite: number; comGasto: number } | null
}

interface Fontes {
  metas: Meta[]
  areas: (id: string) => AreaCfg
  treinos: Treino[]
  pesos: Peso[]
  fichas: Ficha[]
  saude: SaudeCfg
  gastos: Gasto[]
  limiteSemana: number
  gastoAtivo: boolean
}

function resumoMetas(metas: Meta[], p: Periodo) {
  const ms = metas.filter((m) => semanaNo(m.semana, p))
  const feitas = ms.filter((m) => m.feito).length
  return { ms, feitas, pct: ms.length ? Math.round((feitas / ms.length) * 100) : 0 }
}

export function calcularRetro(id: string, f: Fontes): RetroDados | null {
  const p = periodoDe(id)
  const { ms, feitas, pct } = resumoMetas(f.metas, p)
  if (!ms.length) return null

  // Semanas do período em ordem, até a atual
  const ultima = p.fim < semanaAtual() ? p.fim : semanaAtual()
  const semanas: string[] = []
  const primeiraSeg = [...new Set(ms.map((m) => m.semana))].sort()[0]
  for (let w = primeiraSeg; w <= ultima && semanaNo(w, p); w = somaDias(w, 7)) semanas.push(w)
  const taxa = (w: string) => {
    const x = ms.filter((m) => m.semana === w)
    return x.length ? x.filter((m) => m.feito).length / x.length : -1
  }
  const grade = semanas.map((w) => taxa(w) >= BOA)
  let seq = 0, atual = 0
  for (const boa of grade) { atual = boa ? atual + 1 : 0; seq = Math.max(seq, atual) }
  const comMetas = semanas.filter((w) => taxa(w) >= 0)

  // Comparação com o período anterior do mesmo tipo
  const anterior = p.tipo === 'ano' ? String(Number(id) - 1) : (() => {
    const [a, m] = id.split('-').map(Number)
    return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`
  })()
  const ant = resumoMetas(f.metas, periodoDe(anterior))
  const deltaPct = ant.ms.length >= 5 ? pct - ant.pct : null

  // Áreas com pelo menos 3 metas no período
  const areas = [...new Set(ms.map((m) => m.area))]
    .map((a) => {
      const x = ms.filter((m) => m.area === a)
      const cfg = f.areas(a)
      return { nome: cfg.nome, cor: cfg.cor, n: x.length, pct: Math.round((x.filter((m) => m.feito).length / x.length) * 100) }
    })
    .filter((a) => a.n >= 3)
    .sort((a, b) => b.pct - a.pct || b.n - a.n)

  // Meta teimosa: a que mais voltou como pendente (2 vezes ou mais)
  const pend = new Map<string, { texto: string; vezes: number }>()
  for (const m of ms) {
    if (m.origem !== 'pendente') continue
    const k = chave(m.area, m.texto)
    // Mantém o texto da primeira vez que apareceu (as outras podem ter maiúscula/espaço diferente)
    pend.set(k, { texto: pend.get(k)?.texto ?? m.texto.trim(), vezes: (pend.get(k)?.vezes ?? 0) + 1 })
  }
  const teimosa = [...pend.values()].sort((a, b) => b.vezes - a.vezes)[0]

  // Saúde
  const tr = f.treinos.filter((t) => t.data >= p.inicio && t.data <= p.fim)
  const porTipo = f.saude.tipos
    .map((t) => ({ nome: t.nome, cor: t.cor, n: tr.filter((x) => x.tipo === t.id).length }))
    .filter((t) => t.n > 0)
    .sort((a, b) => b.n - a.n)
  let exercicio: { nome: string; de: number; para: number } | null = null
  for (const fi of f.fichas) {
    for (const ex of fi.exercicios) {
      const hist = tr.filter((t) => t.cargas?.[ex.id] != null).sort((a, b) => a.data.localeCompare(b.data))
      if (hist.length < 2) continue
      const de = hist[0].cargas![ex.id], para = hist[hist.length - 1].cargas![ex.id]
      if (para > de && (!exercicio || para - de > exercicio.para - exercicio.de)) exercicio = { nome: ex.nome, de, para }
    }
  }
  const ps = f.pesos.filter((x) => x.data >= p.inicio && x.data <= p.fim).sort((a, b) => a.data.localeCompare(b.data))
  const peso = ps.length >= 2 ? { de: ps[0].kg, para: ps[ps.length - 1].kg } : null
  const saude = tr.length || peso ? { treinos: tr.length, porTipo, exercicio, peso } : null

  // Gasto livre: semanas com gasto que ficaram dentro do limite atual
  let gasto: RetroDados['gasto'] = null
  if (f.gastoAtivo) {
    const porSemana = new Map<string, number>()
    for (const g of f.gastos) if (semanaNo(g.semana, p)) porSemana.set(g.semana, (porSemana.get(g.semana) ?? 0) + (+g.valor || 0))
    if (porSemana.size) gasto = { comGasto: porSemana.size, noLimite: [...porSemana.values()].filter((v) => v <= f.limiteSemana).length }
  }

  return {
    periodo: p,
    semanas: { total: comMetas.length, boas: grade.filter(Boolean).length, seq, grade, feitas, metas: ms.length, pct, deltaPct },
    areas,
    teimosa: teimosa && teimosa.vezes >= 2 ? teimosa : null,
    saude,
    gasto,
  }
}
