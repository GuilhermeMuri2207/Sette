import { useEffect, useState } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { auth } from './firebase'
import { Login } from './components/Login'
import { ToastProvider } from './components/Toast'
import { AreasProvider, useAreas } from './lib/areas'
import { Semana } from './telas/Semana'
import { Ano } from './telas/Ano'
import { Config } from './telas/Config'
import { Onboarding } from './telas/Onboarding'
import { Saude } from './telas/Saude'
import { Privacidade } from './telas/Privacidade'

const TELAS = [
  { id: 'semana', nome: 'Semana' },
  { id: 'saude', nome: 'Saúde' },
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
  const [privacidade, setPrivacidade] = useState(() => location.hash === '#privacidade')

  useEffect(() => onAuthStateChanged(auth, setUser), [])
  useEffect(() => {
    const f = () => setPrivacidade(location.hash === '#privacidade')
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])

  // Abre com ou sem login (o link fica na tela de login e na Config)
  if (privacidade) return <Privacidade />
  if (user === undefined) return <p className="carregando">Carregando…</p>
  if (!user) return <Login />

  return (
    <ToastProvider>
      <AreasProvider uid={user.uid}>
        <Telas user={user} />
      </AreasProvider>
    </ToastProvider>
  )
}

function Telas({ user }: { user: User }) {
  const areas = useAreas()
  const [tela, setTela] = useState<TelaId>(telaDoHash)
  // Fica true do momento em que o usuário é detectado como novo até ele terminar o onboarding
  // (as áreas são salvas no meio do fluxo, então não dá pra depender só de areas.novo)
  const [onboarding, setOnboarding] = useState(false)
  // Evita piscar a Semana vazia antes do onboarding; sem resposta do servidor, segue a vida
  const [esperou, setEsperou] = useState(false)

  useEffect(() => {
    const f = () => setTela(telaDoHash())
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  useEffect(() => {
    const t = setTimeout(() => setEsperou(true), 2500)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    if (areas.novo) setOnboarding(true)
  }, [areas.novo])

  if (onboarding) {
    return (
      <Onboarding
        uid={user.uid}
        nome={user.displayName ?? ''}
        onFim={() => {
          setOnboarding(false)
          location.hash = 'semana'
        }}
      />
    )
  }
  if (!areas.pronto && !esperou) return <p className="carregando">Carregando…</p>

  return (
    <div className="app">
      {tela === 'semana' && <Semana uid={user.uid} />}
      {tela === 'saude' && <Saude uid={user.uid} />}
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
  )
}
