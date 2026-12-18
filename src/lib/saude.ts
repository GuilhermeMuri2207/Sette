import { useEffect, useState } from 'react'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db } from '../firebase'

export interface TipoTreino {
  id: string
  nome: string
  meta: number // vezes por semana
  cor: string
  usaFicha?: boolean
  arquivado?: boolean
}

export interface ItemDieta {
  id: string
  texto: string
  arquivado?: boolean
}

export interface SaudeCfg {
  tipos: TipoTreino[]
  checklist: ItemDieta[]
  pesoAlvo?: number | null
}

export const SAUDE_PADRAO: SaudeCfg = {
  tipos: [
    { id: 'academia', nome: 'Academia', meta: 3, cor: '#2546d8', usaFicha: true },
    { id: 'futevolei', nome: 'Futevôlei', meta: 3, cor: '#f08a24' },
  ],
  checklist: [
    { id: 'dieta', texto: 'Segui a dieta' },
    { id: 'agua', texto: '2 L de água' },
    { id: 'doce', texto: 'Sem doce' },
  ],
  pesoAlvo: null,
}

export interface Treino {
  id: string
  data: string // AAAA-MM-DD
  tipo: string
  fichaId?: string | null
  cargas?: Record<string, number> // exercicio.id → kg
  criado: number
}

export interface Exercicio {
  id: string
  nome: string
  series: number
  reps: string // "10" ou "8-12"
  carga?: number | null // carga inicial, antes de qualquer treino anotado
}

export interface Ficha {
  id: string
  nome: string
  ordem: number
  exercicios: Exercicio[]
}

/** Doc com id = data (AAAA-MM-DD). */
export interface DiaDieta {
  id: string
  itens: Record<string, boolean>
}

export interface Peso {
  id: string
  data: string
  kg: number
  criado: number
}

export const saudeDoc = (uid: string) => doc(db, 'usuarios', uid, 'config', 'saude')

/** Config da saúde com os padrões; nada é gravado até a pessoa mudar algo. */
export function useSaude(uid: string) {
  const [cfg, setCfg] = useState<SaudeCfg>(SAUDE_PADRAO)
  const [carregado, setCarregado] = useState(false)
  useEffect(
    () =>
      onSnapshot(saudeDoc(uid), (d) => {
        setCfg({ ...SAUDE_PADRAO, ...(d.data() as Partial<SaudeCfg> | undefined) })
        setCarregado(true)
      }),
    [uid],
  )
  const salvar = (mudanca: Partial<SaudeCfg>) => setDoc(saudeDoc(uid), { ...cfg, ...mudanca })
  return { cfg, carregado, salvar }
}

export const novoId = () => Math.random().toString(36).slice(2, 10)

/** Treinos que contam pra uma meta do ano automática: tipos escolhidos, dentro do ano da meta. */
export const contarTreinos = (treinos: Treino[], tipos: string[], ano: number) =>
  treinos.filter((t) => tipos.includes(t.tipo) && t.data.startsWith(String(ano))).length

export const fmtKg = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' kg'
