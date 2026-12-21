import { useState } from 'react'
import { signOut, type User } from 'firebase/auth'
import { doc, getDoc, getDocs, setDoc, writeBatch } from 'firebase/firestore'
import { auth, db } from '../firebase'
import { COLECOES, ajustesDoc, caminho, useAjustes } from '../lib/dados'
import { AREAS_LEGADO, NOME_MAX, areasDoc, corLivre, type AreaCfg } from '../lib/areas'
import { AreasConfig } from '../components/AreasConfig'
import { useTema } from '../lib/tema'
import { saudeDoc } from '../lib/saude'
import { ymd } from '../lib/datas'
import { NOME_APP, VERSAO } from '../lib/app'
import { ApagarConta } from '../components/ApagarConta'

export function Config({ user }: { user: User }) {
  const [status, setStatus] = useState('')
  const ajustes = useAjustes(user.uid)
  const { tema, escolher } = useTema()
  const [limite, setLimite] = useState<string | null>(null)
  const [salvo, setSalvo] = useState('')
  const [gastoLocal, setGastoLocal] = useState<boolean | null>(null)
  const gastoOn = gastoLocal ?? ajustes.gastoAtivo !== false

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
      const valoresArea = new Set<string>()
      for (const c of COLECOES) {
        const itens = Object.entries((dados[c] ?? {}) as Record<string, Record<string, unknown>>)
        for (const [, d] of itens) if (typeof d.area === 'string' && d.area) valoresArea.add(d.area)
        // Lotes de até 400 escritas (o limite do Firestore é 500)
        for (let i = 0; i < itens.length; i += 400) {
          const lote = writeBatch(db)
          for (const [id, d] of itens.slice(i, i + 400)) lote.set(doc(db, 'usuarios', user.uid, c, id), d)
          await lote.commit()
          n += Math.min(400, itens.length - i)
        }
      }
      if (dados.config) await setDoc(ajustesDoc(user.uid), dados.config, { merge: true })
      await importarAreas(dados.areas?.lista, valoresArea)
      if (dados.saude) await setDoc(saudeDoc(user.uid), dados.saude)
      setStatus(`Backup restaurado: ${n} itens.`)
    } catch (e) {
      setStatus('Não deu pra importar: ' + (e as Error).message)
    }
  }

  /** Restaura as áreas do backup; backup antigo (sem áreas) só completa as que faltarem. */
  async function importarAreas(doBackup: AreaCfg[] | undefined, valores: Set<string>) {
    if (Array.isArray(doBackup) && doBackup.length) {
      await setDoc(areasDoc(user.uid), { lista: doBackup })
      return
    }
    const atual = (await getDoc(areasDoc(user.uid))).get('lista') as AreaCfg[] | undefined
    const lista = atual ? atual.slice() : []
    const faltando = [...valores].filter((v) => !lista.some((a) => a.id === v))
    if (!faltando.length) return
    for (const v of faltando) {
      const antiga = AREAS_LEGADO.find((a) => a.id === v)
      lista.push(antiga ? { ...antiga } : { id: v, nome: v.slice(0, NOME_MAX), cor: corLivre(lista) })
    }
    await setDoc(areasDoc(user.uid), { lista })
  }

  async function exportar() {
    const saida: Record<string, unknown> = { versao: 1, exportadoEm: ymd(new Date()) }
    for (const c of COLECOES) {
      const snap = await getDocs(caminho(user.uid, c))
      saida[c] = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]))
    }
    saida.config = (await getDoc(ajustesDoc(user.uid))).data() ?? {}
    saida.areas = (await getDoc(areasDoc(user.uid))).data() ?? null
    saida.saude = (await getDoc(saudeDoc(user.uid))).data() ?? null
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
          <label className="interruptor">
            <input type="checkbox" checked={gastoOn}
              onChange={(e) => {
                setGastoLocal(e.target.checked)
                setDoc(ajustesDoc(user.uid), { gastoAtivo: e.target.checked }, { merge: true })
              }} />
            Mostrar o controle na semana
          </label>
          {gastoOn && <>
          <form className="linha-form" onSubmit={(e) => { e.preventDefault(); salvarLimite() }}>
            <span className="prefixo">R$</span>
            <input type="number" inputMode="decimal" step="1" min="0"
              value={limite ?? String(ajustes.limiteSemana)}
              onChange={(e) => { setLimite(e.target.value); setSalvo('') }}
              aria-label="Limite semanal em reais" />
            <button className="btn">Salvar</button>
          </form>
          {salvo && <p className="aviso ok">{salvo}</p>}
          </>}
        </section>

        <section>
          <h2>Aparência</h2>
          <p>Vale só para este aparelho.</p>
          <div className="segmentado" role="radiogroup" aria-label="Tema">
            {([['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']] as const).map(([v, r]) => (
              <button key={v} role="radio" aria-checked={tema === v} onClick={() => escolher(v)}>{r}</button>
            ))}
          </div>
          {tema === 'auto' && <p className="nota">Segue o modo claro/escuro do sistema.</p>}
        </section>

        <AreasConfig uid={user.uid} />

        <details className="recolhe">
          <summary><h2>Backup</h2><span>Guardar ou restaurar seus dados</span></summary>
          <div className="dentro">
            <h3>Baixar backup</h3>
            <p>Salva metas, metas do ano, gastos, áreas, saúde e ajustes num arquivo .json.</p>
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

        <ApagarConta user={user} />

        <p className="versao">
          {NOME_APP} v{VERSAO} · <a href="#privacidade">Privacidade</a>
        </p>
      </main>
    </>
  )
}
