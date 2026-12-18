import { useState } from 'react'
import { signOut, type User } from 'firebase/auth'
import { doc, getDoc, getDocs, setDoc, writeBatch } from 'firebase/firestore'
import { auth, db } from '../firebase'
import { ajustesDoc, caminho, useAjustes } from '../lib/dados'
import { ymd } from '../lib/datas'
import { NOME_APP, VERSAO } from '../lib/app'

const COLECOES = ['metas', 'recorrentes', 'anuais', 'gastos'] as const

export function Config({ user }: { user: User }) {
  const [status, setStatus] = useState('')
  const ajustes = useAjustes(user.uid)
  const [limite, setLimite] = useState<string | null>(null)
  const [salvo, setSalvo] = useState('')

  async function salvarLimite() {
    const v = parseFloat((limite ?? '').replace(',', '.'))
    if (!(v > 0)) return
    await setDoc(ajustesDoc(user.uid), { limiteSemana: Math.round(v * 100) / 100 }, { merge: true })
    setLimite(null)
    setSalvo(`Limite salvo: R$ ${v.toLocaleString('pt-BR')} por semana.`)
  }

  async function importar(arquivo: File) {
    try {
      const dados = JSON.parse(await arquivo.text())
      let n = 0
      for (const c of COLECOES) {
        const itens = Object.entries((dados[c] ?? {}) as Record<string, Record<string, unknown>>)
        // Lotes de até 400 escritas (o limite do Firestore é 500)
        for (let i = 0; i < itens.length; i += 400) {
          const lote = writeBatch(db)
          for (const [id, d] of itens.slice(i, i + 400)) lote.set(doc(db, 'usuarios', user.uid, c, id), d)
          await lote.commit()
          n += Math.min(400, itens.length - i)
        }
      }
      if (dados.config) await setDoc(ajustesDoc(user.uid), dados.config, { merge: true })
      setStatus(`Backup restaurado: ${n} itens.`)
    } catch (e) {
      setStatus('Não deu pra importar: ' + (e as Error).message)
    }
  }

  async function exportar() {
    const saida: Record<string, unknown> = { versao: 1, exportadoEm: ymd(new Date()) }
    for (const c of COLECOES) {
      const snap = await getDocs(caminho(user.uid, c))
      saida[c] = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]))
    }
    saida.config = (await getDoc(ajustesDoc(user.uid))).data() ?? {}
    const url = URL.createObjectURL(new Blob([JSON.stringify(saida, null, 1)], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `sette-${ymd(new Date())}.json` })
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <header className="topo">
        <div className="largura">
          <h1 className="titulo">Config</h1>
        </div>
      </header>
      <main className="largura conteudo config">
        <section>
          <h2>Gasto livre da semana</h2>
          <p>Quanto você pode gastar por semana fora das contas fixas.</p>
          <form className="linha-form" onSubmit={(e) => { e.preventDefault(); salvarLimite() }}>
            <span className="prefixo">R$</span>
            <input type="number" inputMode="decimal" step="1" min="0"
              value={limite ?? String(ajustes.limiteSemana)}
              onChange={(e) => { setLimite(e.target.value); setSalvo('') }}
              aria-label="Limite semanal em reais" />
            <button className="btn">Salvar</button>
          </form>
          {salvo && <p className="aviso ok">{salvo}</p>}
        </section>

        <details className="recolhe">
          <summary><h2>Backup</h2><span>Guardar ou restaurar seus dados</span></summary>
          <div className="dentro">
            <h3>Baixar backup</h3>
            <p>Salva metas, metas do ano, gastos e ajustes num arquivo .json.</p>
            <button className="btn" onClick={exportar}>Baixar backup</button>
            <h3>Restaurar backup</h3>
            <p>Escolha um arquivo de backup. Itens com o mesmo id são substituídos; nada é apagado.</p>
            <input type="file" accept="application/json,.json" onChange={(e) => e.target.files?.[0] && importar(e.target.files[0])} />
            {status && <p className="aviso">{status}</p>}
          </div>
        </details>

        <section className="conta">
          {user.photoURL && <img src={user.photoURL} alt="" width={44} height={44} referrerPolicy="no-referrer" />}
          <div>
            <b>{user.displayName}</b>
            <span>{user.email}</span>
          </div>
          <button className="btn claro" onClick={() => signOut(auth)}>Sair</button>
        </section>
        <p className="versao">{NOME_APP} v{VERSAO}</p>
      </main>
    </>
  )
}
