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
        <h1>{NOME_APP}</h1>
        <p>Metas do ano, checklist da semana, treinos e alimentação num lugar só.</p>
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
    </main>
  )
}
