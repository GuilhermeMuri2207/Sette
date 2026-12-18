import { useState, type FormEvent } from 'react'
import { doc, setDoc, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { ajustesDoc, caminho } from '../lib/dados'
import { NOME_MAX, PALETA, areasDoc, novoIdArea, type AreaCfg } from '../lib/areas'
import { semanaAtual } from '../lib/datas'
import { NOME_APP } from '../lib/app'

const SUGESTOES = ['Trabalho', 'Finanças', 'Estudos', 'Saúde', 'Casa', 'Família']

interface Rascunho {
  texto: string
  repete: boolean
}

/** Primeiro acesso: boas-vindas → áreas → primeiras metas → gasto livre. */
export function Onboarding({ uid, nome, onFim }: { uid: string; nome: string; onFim: () => void }) {
  const [passo, setPasso] = useState(0)
  const [escolhidas, setEscolhidas] = useState<string[]>([])
  const [outra, setOutra] = useState('')
  const [areas, setAreas] = useState<AreaCfg[]>([])
  const [metas, setMetas] = useState<Record<string, Rascunho>>({})
  const [limite, setLimite] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  const primeiroNome = nome.trim().split(/\s+/)[0]
  const opcoes = [...SUGESTOES, ...escolhidas.filter((e) => !SUGESTOES.includes(e))]
  const marcada = (n: string) => escolhidas.includes(n)
  const alternar = (n: string) => setEscolhidas(marcada(n) ? escolhidas.filter((e) => e !== n) : [...escolhidas, n])

  function adicionarOutra(e: FormEvent) {
    e.preventDefault()
    const t = outra.trim()
    if (!t) return
    const igual = opcoes.find((o) => o.toLowerCase() === t.toLowerCase())
    if (igual) { if (!marcada(igual)) alternar(igual) } else setEscolhidas([...escolhidas, t])
    setOutra('')
  }

  async function salvarAreas() {
    setSalvando(true)
    setErro('')
    const lista = escolhidas.map((n, i) => ({ id: novoIdArea(), nome: n, cor: PALETA[i % PALETA.length] }))
    try {
      // Gasto livre começa desligado; o último passo liga se a pessoa quiser
      await setDoc(ajustesDoc(uid), { gastoAtivo: false }, { merge: true })
      await setDoc(areasDoc(uid), { lista })
      setAreas(lista)
      setPasso(2)
    } catch (e) {
      setErro('Não deu pra salvar: ' + (e as Error).message)
    } finally {
      setSalvando(false)
    }
  }

  async function salvarMetas() {
    const preenchidas = areas.filter((a) => metas[a.id]?.texto.trim())
    if (preenchidas.length) {
      setSalvando(true)
      const lote = writeBatch(db)
      const semana = semanaAtual()
      let t = Date.now()
      for (const a of preenchidas) {
        const { texto, repete } = metas[a.id]
        lote.set(doc(caminho(uid, 'metas')), { semana, area: a.id, texto: texto.trim(), feito: false, obs: '', origem: '', criado: t++ })
        if (repete) lote.set(doc(caminho(uid, 'recorrentes')), { area: a.id, texto: texto.trim() })
      }
      try {
        await lote.commit()
      } catch (e) {
        setSalvando(false)
        return setErro('Não deu pra salvar: ' + (e as Error).message)
      }
      setSalvando(false)
    }
    setErro('')
    setPasso(3)
  }

  async function terminar(ativar: boolean) {
    let mudanca: Record<string, unknown> = { gastoAtivo: false }
    if (ativar) {
      const v = parseFloat(limite.replace(',', '.'))
      if (!(v > 0)) return setErro('Coloca um valor maior que zero, ou escolhe "Agora não".')
      mudanca = { gastoAtivo: true, limiteSemana: Math.round(v * 100) / 100 }
    }
    setSalvando(true)
    await setDoc(ajustesDoc(uid), mudanca, { merge: true }).catch(() => {})
    onFim()
  }

  const pontos = (
    <ol className="onb-pontos" aria-label={`Passo ${passo} de 3`}>
      {[1, 2, 3].map((i) => <li key={i} className={i <= passo ? 'on' : ''} />)}
    </ol>
  )

  return (
    <main className="onb largura">
      {passo === 0 && (
        <section className="onb-boas">
          <h1>{primeiroNome ? `Oi, ${primeiroNome}.` : 'Oi.'}</h1>
          <p>O {NOME_APP} é sua agenda de metas da semana: você anota o que quer fazer, risca o que fez e vê as semanas boas se acumulando.</p>
          <button className="btn verde grande" onClick={() => setPasso(1)}>Começar</button>
        </section>
      )}

      {passo === 1 && (
        <section>
          {pontos}
          <h1>O que entra na sua semana?</h1>
          <p>Escolha as áreas em que você quer ter metas. Dá pra mudar tudo depois em Config.</p>
          <div className="chips" role="group" aria-label="Áreas">
            {opcoes.map((o) => (
              <button key={o} type="button" className="chip" aria-pressed={marcada(o)} onClick={() => alternar(o)}>
                {marcada(o) && <span aria-hidden>✓ </span>}{o}
              </button>
            ))}
          </div>
          <form className="linha-form" onSubmit={adicionarOutra}>
            <input value={outra} maxLength={NOME_MAX} placeholder="Outra área" aria-label="Outra área" onChange={(e) => setOutra(e.target.value)} />
            <button className="btn claro">Adicionar</button>
          </form>
          {erro && <p className="aviso">{erro}</p>}
          <div className="onb-acoes">
            <button className="btn verde grande" disabled={!escolhidas.length || salvando} onClick={salvarAreas}>
              {escolhidas.length ? 'Continuar' : 'Escolha pelo menos uma'}
            </button>
          </div>
        </section>
      )}

      {passo === 2 && (
        <section>
          {pontos}
          <h1>Primeiras metas da semana</h1>
          <p>Uma coisa por área que você quer fazer até domingo. Pode deixar em branco.</p>
          <div className="onb-metas">
            {areas.map((a) => {
              const r = metas[a.id] ?? { texto: '', repete: false }
              const muda = (m: Partial<Rascunho>) => setMetas({ ...metas, [a.id]: { ...r, ...m } })
              return (
                <div key={a.id} className="onb-meta" style={{ boxShadow: `inset 4px 0 ${a.cor}` }}>
                  <label htmlFor={'m-' + a.id}>{a.nome}</label>
                  <input id={'m-' + a.id} value={r.texto} maxLength={140} placeholder={`Uma meta de ${a.nome.toLowerCase()}`}
                    onChange={(e) => muda({ texto: e.target.value })} />
                  <label className="repete">
                    <input type="checkbox" checked={r.repete} onChange={(e) => muda({ repete: e.target.checked })} /> Toda semana
                  </label>
                </div>
              )
            })}
          </div>
          {erro && <p className="aviso">{erro}</p>}
          <div className="onb-acoes">
            <button className="btn claro grande" disabled={salvando} onClick={() => { setErro(''); setPasso(3) }}>Pular</button>
            <button className="btn verde grande" disabled={salvando} onClick={salvarMetas}>Continuar</button>
          </div>
        </section>
      )}

      {passo === 3 && (
        <section>
          {pontos}
          <h1>Quer controlar um gasto livre?</h1>
          <p>É quanto você pode gastar por semana fora das contas fixas. O {NOME_APP} mostra quanto já foi e quanto ainda dá por dia.</p>
          <form className="linha-form" onSubmit={(e) => { e.preventDefault(); terminar(true) }}>
            <span className="prefixo">R$</span>
            <input type="number" inputMode="decimal" step="1" min="0" value={limite} placeholder="Por semana"
              aria-label="Gasto livre por semana em reais" onChange={(e) => { setLimite(e.target.value); setErro('') }} />
          </form>
          {erro && <p className="aviso">{erro}</p>}
          <div className="onb-acoes">
            <button className="btn claro grande" disabled={salvando} onClick={() => terminar(false)}>Agora não</button>
            <button className="btn verde grande" disabled={salvando} onClick={() => terminar(true)}>Salvar e começar</button>
          </div>
        </section>
      )}
    </main>
  )
}
