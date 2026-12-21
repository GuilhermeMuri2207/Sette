import { signInWithPopup } from 'firebase/auth'
import { useState } from 'react'
import { auth, google, configurado } from '../firebase'
import { NOME_APP } from '../lib/app'

export function Login() {
  const [erro, setErro] = useState('')
  return (
    <main className="login">
      <div className="marca">
        <img src="/icone.svg" alt="" width={72} height={72} />
        <h1><span className="marca-texto">{NOME_APP}</span></h1>
        <p>Suas metas da semana numa agenda de bolso: anote, risque o que fez e veja as semanas boas se acumulando.</p>
      </div>
      {configurado ? (
        <button
          className="btn grande"
          onClick={() => signInWithPopup(auth, google).catch((e) => setErro(e.message))}
        >
          Entrar com Google
        </button>
      ) : (
        <p className="aviso">
          Falta configurar o Firebase: copie <code>.env.example</code> para <code>.env.local</code> e preencha os dados do
          seu projeto.
        </p>
      )}
      {erro && <p className="aviso">{erro}</p>}
      <a className="rodape" href="#privacidade">Privacidade</a>
    </main>
  )
}
