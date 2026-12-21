import { useState } from 'react'
import type { User } from 'firebase/auth'
import { PALAVRA_APAGAR, apagarConta, erroApagar, type EtapaApagar } from '../lib/conta'

const TEXTO_ETAPA: Record<EtapaApagar, string> = {
  confirmando: 'Confirme com o Google na janela que abriu…',
  'apagando-dados': 'Apagando seus dados…',
  'apagando-conta': 'Apagando a conta…',
}

/** Zona de perigo da Config: apaga todos os dados e a conta, com confirmação digitada. */
export function ApagarConta({ user }: { user: User }) {
  const [palavra, setPalavra] = useState('')
  const [etapa, setEtapa] = useState<EtapaApagar | null>(null)
  const [erro, setErro] = useState('')
  const liberado = palavra.trim().toUpperCase() === PALAVRA_APAGAR && !etapa

  async function apagar() {
    setErro('')
    try {
      await apagarConta(user, setEtapa)
      // Deu certo: o onAuthStateChanged recebe null e o App troca pra tela de login
    } catch (e) {
      setErro(erroApagar(e))
      setEtapa(null)
    }
  }

  return (
    <details className="recolhe apagar-conta">
      <summary><h2>Apagar minha conta</h2><span>Some com tudo, sem volta</span></summary>
      <div className="dentro">
        <p>
          Apaga para sempre suas metas, metas do ano, gastos, áreas, treinos, fichas, dieta, peso e ajustes, e
          também a sua conta no Sette. Não dá pra desfazer. Se quiser guardar uma cópia, baixe o backup antes.
        </p>
        <form onSubmit={(e) => { e.preventDefault(); if (liberado) apagar() }}>
          <label htmlFor="palavra-apagar">
            Para confirmar, digite <b>{PALAVRA_APAGAR}</b>
          </label>
          <input id="palavra-apagar" value={palavra} onChange={(e) => setPalavra(e.target.value)}
            autoComplete="off" autoCapitalize="characters" spellCheck={false} disabled={!!etapa} />
          <button className="btn perigo-cheio" disabled={!liberado}>Apagar tudo e sair</button>
        </form>
        {etapa && <p className="aviso ok" role="status">{TEXTO_ETAPA[etapa]}</p>}
        {erro && <p className="aviso" role="alert">{erro}</p>}
      </div>
    </details>
  )
}
