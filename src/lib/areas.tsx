import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { collection, doc, getDocsFromServer, onSnapshot, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { caminho } from './dados'

/**
 * Áreas do usuário, guardadas num doc só: usuarios/{uid}/config/areas = { lista: [...] }.
 * A ordem do array é a ordem na tela.
 *
 * O campo `area` das metas, recorrentes e metas do ano guarda o ID da área.
 * As 5 áreas antigas usam o nome antigo como id ("Finanças", "Saroma"...), então
 * nada precisou ser reescrito e backups antigos continuam valendo. Renomear muda só `nome`.
 */
export interface AreaCfg {
  id: string
  nome: string
  cor: string
  arquivada?: boolean
}

/** Cores testadas no papel azulado e no modo azul-noite. */
export const PALETA = [
  '#00a862', // verde
  '#2f6fe4', // azul
  '#8b5cf6', // violeta
  '#d9468f', // rosa
  '#f08a24', // laranja
  '#0ea5a4', // verde-água
  '#e5484d', // vermelho
  '#c99a06', // mostarda
  '#a0603a', // terracota
  '#6b7a99', // ardósia
]

export const AREAS_LEGADO: AreaCfg[] = [
  { id: 'Finanças', nome: 'Finanças', cor: '#00a862' },
  { id: 'Trabalho', nome: 'Trabalho', cor: '#2f6fe4' },
  { id: 'Projetos pessoais', nome: 'Projetos pessoais', cor: '#8b5cf6' },
  { id: 'Saroma', nome: 'Saroma', cor: '#d9468f' },
  { id: 'Vida pessoal', nome: 'Vida pessoal', cor: '#f08a24' },
]

const COR_SEM_AREA = '#8a91a6'
export const NOME_MAX = 30

export const areasDoc = (uid: string) => doc(db, 'usuarios', uid, 'config', 'areas')
export const novoIdArea = () => doc(collection(db, '_')).id

/** Primeira cor da paleta que ainda ninguém usa (ou a seguinte na roda). */
export const corLivre = (lista: AreaCfg[]) =>
  PALETA.find((c) => !lista.some((a) => a.cor === c)) ?? PALETA[lista.length % PALETA.length]

/**
 * Monta a lista de áreas a partir dos valores de `area` encontrados nos dados:
 * as antigas na ordem de sempre (só as que aparecem, mais todas se houver alguma antiga),
 * depois qualquer outra que tenha vindo, com cor da paleta.
 */
export function areasDosDados(valores: Iterable<string>): AreaCfg[] {
  const vistos = new Set([...valores].filter(Boolean))
  const temLegado = AREAS_LEGADO.some((a) => vistos.has(a.id))
  const lista: AreaCfg[] = temLegado ? AREAS_LEGADO.map((a) => ({ ...a })) : []
  for (const v of vistos) {
    if (lista.some((a) => a.id === v)) continue
    lista.push({ id: v, nome: v.slice(0, NOME_MAX), cor: corLivre(lista) })
  }
  return lista
}

interface Estado {
  /** Todas as áreas, na ordem, arquivadas incluídas. */
  lista: AreaCfg[]
  /** Só as ativas, na ordem. */
  ativas: AreaCfg[]
  /** Já sabemos o que tem no servidor (lista carregada ou migração decidida). */
  pronto: boolean
  /** Usuário sem áreas e sem nenhum dado: é aqui que entra o onboarding. */
  novo: boolean
  /** Dados da área pelo id; nunca quebra (área sumida vira cinza). */
  da: (id: string) => AreaCfg
  salvar: (lista: AreaCfg[]) => Promise<void>
}

const Ctx = createContext<Estado | null>(null)

export function useAreas() {
  const e = useContext(Ctx)
  if (!e) throw new Error('useAreas fora do AreasProvider')
  return e
}

// Evita rodar a migração duas vezes (StrictMode monta o efeito em dobro)
const migrando = new Set<string>()

async function migrarOuMarcarNovo(uid: string): Promise<boolean> {
  const valores: string[] = []
  for (const c of ['metas', 'recorrentes', 'anuais'] as const) {
    const snap = await getDocsFromServer(caminho(uid, c))
    snap.forEach((d) => valores.push(String(d.get('area') ?? '')))
  }
  if (!valores.length) return true // usuário novo: nada pra migrar
  await setDoc(areasDoc(uid), { lista: areasDosDados(valores) })
  return false
}

export function AreasProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const [lista, setLista] = useState<AreaCfg[]>([])
  const [pronto, setPronto] = useState(false)
  const [novo, setNovo] = useState(false)

  useEffect(() => {
    setPronto(false)
    setNovo(false)
    return onSnapshot(areasDoc(uid), (snap) => {
      if (snap.exists()) {
        setLista((snap.get('lista') as AreaCfg[] | undefined) ?? [])
        setNovo(false)
        setPronto(true)
        return
      }
      setLista([])
      // Só decide com a resposta do servidor (o cache pode estar vazio por ser a primeira vez)
      if (snap.metadata.fromCache || migrando.has(uid)) return
      migrando.add(uid)
      migrarOuMarcarNovo(uid)
        .then((ehNovo) => {
          if (ehNovo) {
            setNovo(true)
            setPronto(true)
          }
        })
        .catch(() => {}) // sem internet: tenta de novo na próxima abertura
        .finally(() => migrando.delete(uid))
    })
  }, [uid])

  const valor = useMemo<Estado>(() => {
    const porId = new Map(lista.map((a) => [a.id, a]))
    const legado = new Map(AREAS_LEGADO.map((a) => [a.id, a]))
    return {
      lista,
      ativas: lista.filter((a) => !a.arquivada),
      pronto,
      novo,
      da: (id) => porId.get(id) ?? legado.get(id) ?? { id, nome: id || 'Sem área', cor: COR_SEM_AREA },
      salvar: (nova) => setDoc(areasDoc(uid), { lista: nova }),
    }
  }, [lista, pronto, novo, uid])

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}
