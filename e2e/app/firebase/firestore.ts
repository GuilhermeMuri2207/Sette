// Firestore falso, em memória, pros testes de ponta a ponta.
// Implementa só o que o Sette usa. Os dados ficam em window.__store (os testes leem e conferem).
/* eslint-disable @typescript-eslint/no-explicit-any */
type Dados = Record<string, any>
const store = new Map<string, Dados>()
const ouvintes = new Set<{ path: string; col: boolean; cb: (s: any) => void }>()
let auto = 0
;(window as any).__store = store
// Pros testes: mexer num doc "por fora" e avisar a tela
;(window as any).__gravar = (path: string, d: Dados) => { store.set(path, d); avisar() }

export const seed = (path: string, d: Dados) => store.set(path, d)

const docSnap = (path: string) => {
  const d = store.get(path)
  return { id: path.split('/').pop(), exists: () => !!d, get: (k: string) => d?.[k], data: () => d, metadata: { fromCache: false } }
}
const colSnap = (path: string) => {
  const docs = [...store.keys()]
    .filter((k) => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/'))
    .map((k) => ({ id: k.split('/').pop(), ref: { path: k }, data: () => store.get(k), get: (f: string) => store.get(k)?.[f] }))
  return { docs, forEach: (f: any) => docs.forEach(f), metadata: { fromCache: false } }
}
const avisar = () => setTimeout(() => ouvintes.forEach((o) => o.cb(o.col ? colSnap(o.path) : docSnap(o.path))))
const semUndefined = (d: Dados) => {
  // O Firestore de verdade recusa undefined; aqui também, pra pegar o erro nos testes
  if (Object.values(d).some((v) => v === undefined)) throw new Error('Firestore falso: valor undefined em ' + JSON.stringify(d))
}

export const initializeFirestore = () => ({})
export const persistentLocalCache = () => ({})
export const persistentMultipleTabManager = () => ({})
export const collection = (_db: any, ...s: string[]) => ({ col: true, path: s.join('/') })
export const doc = (a: any, ...s: string[]) => {
  if (a?.col) { const id = s[0] ?? 'auto' + ++auto; return { path: a.path + '/' + id, id } }
  const path = s.join('/')
  return { path, id: s[s.length - 1] }
}
export const onSnapshot = (ref: any, cb: any) => {
  const o = { path: ref.path, col: !!ref.col, cb }
  ouvintes.add(o)
  setTimeout(() => cb(o.col ? colSnap(o.path) : docSnap(o.path)), 30)
  return () => ouvintes.delete(o)
}
export const getDocsFromServer = async (c: any) => colSnap(c.path)
export const getDocs = getDocsFromServer
export const getDoc = async (r: any) => docSnap(r.path)
export const setDoc = async (r: any, d: Dados, o?: any) => {
  semUndefined(d)
  store.set(r.path, o?.merge ? { ...store.get(r.path), ...d } : structuredClone(d))
  avisar()
}
export const addDoc = async (c: any, d: Dados) => { const r = doc(c); await setDoc(r, d); return r }
export const updateDoc = async (r: any, d: Dados) => { semUndefined(d); store.set(r.path, { ...store.get(r.path), ...d }); avisar() }
export const deleteDoc = async (r: any) => { store.delete(r.path); avisar() }
export const writeBatch = () => {
  const ops: (() => void)[] = []
  return {
    set: (r: any, d: Dados) => { semUndefined(d); ops.push(() => store.set(r.path, d)) },
    update: (r: any, d: Dados) => { semUndefined(d); ops.push(() => store.set(r.path, { ...store.get(r.path), ...d })) },
    delete: (r: any) => { ops.push(() => store.delete(r.path)) },
    commit: async () => { ops.forEach((f) => f()); avisar() },
  }
}
export type QuerySnapshot<T> = { docs: { id: string; data: () => T }[] }
export type DocumentData = Dados
