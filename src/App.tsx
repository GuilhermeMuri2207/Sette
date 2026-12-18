import { useEffect, useState } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { auth } from './firebase'
import { Login } from './components/Login'
import { ToastProvider } from './components/Toast'
import { AreasProvider } from './lib/areas'
import { Semana } from './telas/Semana'
import { Ano } from './telas/Ano'
import { Config } from './telas/Config'

const TELAS = [
  { id: 'semana', nome: 'Semana' },
  { id: 'ano', nome: 'Ano' },
  { id: 'config', nome: 'Config' },
] as const
type TelaId = (typeof TELAS)[number]['id']

const telaDoHash = (): TelaId => {
  const h = location.hash.slice(1)
  return (TELAS.find((t) => t.id === h)?.id ?? 'semana') as TelaId
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [tela, setTela] = useState<TelaId>(telaDoHash)

  useEffect(() => onAuthStateChanged(auth, setUser), [])
  useEffect(() => {
    const f = () => setTela(telaDoHash())
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])

  if (user === undefined) return <p className="carregando">Carregando…</p>
  if (!user) return <Login />

  return (
    <ToastProvider>
      <AreasProvider uid={user.uid}>
      <div className="app">
        {tela === 'semana' && <Semana uid={user.uid} />}
        {tela === 'ano' && <Ano uid={user.uid} />}
        {tela === 'config' && <Config user={user} />}
        <nav className="abas" aria-label="Telas">
          {TELAS.map((t) => (
            <a key={t.id} href={'#' + t.id} aria-current={tela === t.id ? 'page' : undefined}>
              {t.nome}
            </a>
          ))}
        </nav>
      </div>
      </AreasProvider>
    </ToastProvider>
  )
}
