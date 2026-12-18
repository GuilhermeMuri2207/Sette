import { useEffect, useState } from 'react'
import { collection, onSnapshot, type QuerySnapshot, type DocumentData } from 'firebase/firestore'
import { db } from '../firebase'

export const AREAS = [
  { nome: 'Finanças', cor: '#00a862' },
  { nome: 'Trabalho', cor: '#2f6fe4' },
  { nome: 'Projetos pessoais', cor: '#8b5cf6' },
  { nome: 'Saroma', cor: '#d9468f' },
  { nome: 'Vida pessoal', cor: '#f08a24' },
] as const

export type Area = (typeof AREAS)[number]['nome']
export const corDa = (a: string) => AREAS.find((x) => x.nome === a)?.cor ?? '#00a862'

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
}

export interface Recorrente {
  id: string
  area: Area
  texto: string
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
}

export const caminho = (uid: string, colecao: 'metas' | 'recorrentes' | 'anuais') =>
  collection(db, 'usuarios', uid, colecao)

/** Assina uma coleção do usuário e devolve a lista atualizada em tempo real. */
export function useColecao<T extends { id: string }>(uid: string, nome: 'metas' | 'recorrentes' | 'anuais') {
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

export const brl = (n: number) => 'R$ ' + Math.round(n).toLocaleString('pt-BR')
