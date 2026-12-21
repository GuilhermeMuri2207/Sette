import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, type QuerySnapshot, type DocumentData } from 'firebase/firestore'
import { db } from '../firebase'

/** Id da área (ver lib/areas.tsx). As áreas antigas usam o nome antigo como id. */
export type Area = string

export type Origem = '' | 'recorrente' | 'pendente'

export interface Meta {
  id: string
  semana: string // segunda-feira AAAA-MM-DD
  area: Area
  texto: string
  feito: boolean
  obs: string
  origem: Origem
  criado: number
  /** Dia marcado (AAAA-MM-DD, dentro da semana). Sem dia = vale a semana toda. */
  dia?: string | null
}

export interface Recorrente {
  id: string
  area: Area
  texto: string
  /** 0 = segunda … 6 = domingo. A meta nasce nesse dia em toda semana nova. */
  diaSemana?: number | null
}

export interface Anual {
  id: string
  titulo: string
  area: Area
  alvo: number
  atual: number
  prazo: string
  ordem: number
  nota?: string
  unidade?: string // sem unidade = reais
  arquivada?: boolean // só metas batidas são arquivadas
  /** Meta que conta treinos sozinha: o `atual` é calculado a partir dos treinos desses tipos. */
  auto?: { tipos: string[] } | null
}

export interface Gasto {
  id: string
  semana: string // segunda-feira AAAA-MM-DD
  valor: number
  desc: string
  criado: number
}

export interface Ajustes {
  limiteSemana: number
  /** false = card de gasto livre escondido. Sem o campo (usuários antigos) = ligado. */
  gastoAtivo?: boolean
  /** Segunda-feira da última semana cujo resumo foi fechado. */
  resumoVisto?: string
  /** Retrospectivas já abertas ou dispensadas ("2026", "2026-11"…), pra não avisar de novo. */
  retrosVistos?: string[]
}
export const AJUSTES_PADRAO: Ajustes = { limiteSemana: 210 }

export type Colecao = 'metas' | 'recorrentes' | 'anuais' | 'gastos' | 'treinos' | 'fichas' | 'dieta' | 'pesos'
/** Todas as coleções de dados do usuário (backup e apagar conta usam esta lista). */
export const COLECOES = ['metas', 'recorrentes', 'anuais', 'gastos', 'treinos', 'fichas', 'dieta', 'pesos'] as const satisfies readonly Colecao[]

export const caminho = (uid: string, colecao: Colecao) => collection(db, 'usuarios', uid, colecao)
export const ajustesDoc = (uid: string) => doc(db, 'usuarios', uid, 'config', 'geral')

/** Ajustes do usuário (limite da semana etc.), com valores padrão. */
export function useAjustes(uid: string) {
  const [ajustes, setAjustes] = useState<Ajustes & { carregado: boolean }>({ ...AJUSTES_PADRAO, carregado: false })
  useEffect(
    () =>
      onSnapshot(ajustesDoc(uid), (d) =>
        setAjustes({ ...AJUSTES_PADRAO, ...(d.data() as Partial<Ajustes> | undefined), carregado: true }),
      ),
    [uid],
  )
  return ajustes
}

/** Assina uma coleção do usuário e devolve a lista atualizada em tempo real. */
export function useColecao<T extends { id: string }>(uid: string, nome: Colecao) {
  const [itens, setItens] = useState<T[]>([])
  const [pronto, setPronto] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    const parar = onSnapshot(
      caminho(uid, nome),
      (snap: QuerySnapshot<DocumentData>) => {
        setItens(snap.docs.map((d) => ({ ...(d.data() as Omit<T, 'id'>), id: d.id }) as T))
        if (!snap.metadata.fromCache) setPronto(true)
      },
      (e) => setErro(e.message),
    )
    return parar
  }, [uid, nome])

  return { itens, pronto, erro }
}

export const chave = (area: string, texto: string) => `${area}|${texto.trim().toLowerCase()}`

/** Aceita "72", "72.5", "72,5" e "1.500,50". */
export const lerNumero = (s: string) => {
  const t = s.trim().replace(/\s|R\$|kg/gi, '')
  return parseFloat(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t)
}

export const brl = (n: number) => 'R$ ' + Math.round(n).toLocaleString('pt-BR')
export const brl2 = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
/** Com centavos só quando tem: R$ 6.000 e R$ 1.500,50. */
export const brlc = (n: number) => {
  const c = Math.round(n * 100) / 100
  return Number.isInteger(c) ? brl(c) : 'R$ ' + c.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
