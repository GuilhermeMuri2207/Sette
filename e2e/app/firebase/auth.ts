// Login falso: ?nome=Lia muda o nome; ?sair mostra a tela de login
/* eslint-disable @typescript-eslint/no-explicit-any */
export const getAuth = () => ({ currentUser: null as any })
export class GoogleAuthProvider {}
export const onAuthStateChanged = (_a: any, cb: any) => {
  setTimeout(() => {
    const q = new URLSearchParams(location.search)
    cb(q.has('sair') ? null : { uid: 'u1', displayName: q.get('nome') ?? 'Muri', email: 'teste@exemplo.com', photoURL: null })
  })
  return () => {}
}
export const signOut = async () => {}
export const signInWithPopup = async () => {}
export const signInWithRedirect = async () => {}
export type User = any
