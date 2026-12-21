// Login falso: ?nome=Lia muda o nome; ?sair mostra a tela de login
// window.__reauthFalha = 'auth/...' faz a reautenticação falhar com esse código (ex.: fechar o popup)
/* eslint-disable @typescript-eslint/no-explicit-any */
const ouvintes = new Set<(u: any) => void>()
export const getAuth = () => ({ currentUser: null as any })
export class GoogleAuthProvider {}
export const onAuthStateChanged = (_a: any, cb: any) => {
  ouvintes.add(cb)
  setTimeout(() => {
    const q = new URLSearchParams(location.search)
    cb(q.has('sair') ? null : { uid: 'u1', displayName: q.get('nome') ?? 'Muri', email: 'teste@exemplo.com', photoURL: null })
  })
  return () => ouvintes.delete(cb)
}
export const signOut = async () => {}
export const signInWithPopup = async () => {}
export const signInWithRedirect = async () => {}
export type User = any
export const reauthenticateWithPopup = async () => {
  const code = (window as any).__reauthFalha
  if (code) throw Object.assign(new Error('Firebase: Error (' + code + ').'), { code })
}
export const deleteUser = async () => {
  ;(window as any).__contaApagada = true
  setTimeout(() => ouvintes.forEach((cb) => cb(null)))
}
