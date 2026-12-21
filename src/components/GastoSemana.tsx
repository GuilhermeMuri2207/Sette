import { useEffect, useState, type FormEvent } from 'react'
import { addDoc, deleteDoc, doc, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { brl2, caminho, lerNumero, useAjustes, useColecao, type Gasto } from '../lib/dados'
import { parse, semanaAtual, somaDias } from '../lib/datas'
import { useToast } from './Toast'

/** Gasto livre da semana: na Semana é só um resumo; tocar (ou abrir #gasto) sobe a folha pra lançar e ver a lista. */
export function GastoSemana({ uid, semana }: { uid: string; semana: string }) {
  const { limiteSemana } = useAjustes(uid)
  const gastos = useColecao<Gasto>(uid, 'gastos')
  const toast = useToast()
  const [valor, setValor] = useState('')
  const [desc, setDesc] = useState('')
  // Abre direto pelo link #gasto (atalho na tela de início ou no app Atalhos do iPhone)
  const [aberto, setAberto] = useState(() => location.hash === '#gasto')
  useEffect(() => {
    const f = () => location.hash === '#gasto' && setAberto(true)
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  useEffect(() => {
    if (!aberto) return
    const f = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [aberto])
  function fechar() {
    setAberto(false)
    if (location.hash === '#gasto') history.replaceState(null, '', '#semana')
  }

  const da = gastos.itens.filter((g) => g.semana === semana).sort((a, b) => b.criado - a.criado)
  const total = da.reduce((s, g) => s + (+g.valor || 0), 0)
  const sobra = limiteSemana - total
  const p = limiteSemana ? Math.min(100, (total / limiteSemana) * 100) : 0

  // Dias que faltam na semana (contando hoje), só para a semana atual
  let porDia = ''
  if (semana === semanaAtual() && sobra > 0) {
    const hoje = new Date()
    const fim = parse(somaDias(semana, 6))
    const dias = Math.round((fim.getTime() - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime()) / 864e5) + 1
    porDia = ` · dá ${brl2(sobra / dias)}/dia até domingo`
  }

  async function lancar(e: FormEvent) {
    e.preventDefault()
    const v = lerNumero(valor)
    if (!(v > 0)) return
    setValor('')
    setDesc('')
    fechar()
    await addDoc(caminho(uid, 'gastos'), { semana, valor: Math.round(v * 100) / 100, desc: desc.trim(), criado: Date.now() })
    toast(`${brl2(v)} lançado`)
  }

  async function apagar(g: Gasto) {
    const { id, ...dados } = g
    const ref = doc(db, 'usuarios', uid, 'gastos', id)
    await deleteDoc(ref)
    toast('Gasto apagado', () => setDoc(ref, dados))
  }

  return (
    <>
      <button className={'gasto' + (sobra < 0 ? ' estourou' : '')} onClick={() => setAberto(true)} aria-label={`Gasto livre: ${brl2(total)} de ${brl2(limiteSemana)}. Abrir gastos`}>
        <span className="gasto-linha">
          <b>Gasto livre</b>
          <span className="gasto-valor">{brl2(total)} <small>de {brl2(limiteSemana)}</small></span>
        </span>
        <span className="t"><i style={{ width: p.toFixed(1) + '%' }} /></span>
        <span className="gasto-sub">
          {sobra >= 0 ? `Sobra ${brl2(sobra)}${porDia}` : `Estourou ${brl2(-sobra)}`}
          <span className="gasto-mais" aria-hidden>+ Gasto</span>
        </span>
      </button>

      {aberto && (
        <div className="folha-fundo" onClick={(e) => e.target === e.currentTarget && fechar()}>
          <div className="folha folha-gasto" role="dialog" aria-modal="true" aria-label="Gastos da semana">
            <div className="folha-pegador" aria-hidden />
            <form onSubmit={lancar}>
              <div className="gasto-entrada">
                <span className="prefixo">R$</span>
                <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00"
                  aria-label="Valor do gasto" autoFocus />
              </div>
              <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Com o quê (opcional)" maxLength={60} aria-label="Descrição do gasto" />
              <div className="folha-botoes">
                <button type="button" className="btn claro" onClick={fechar}>Fechar</button>
                <button className="btn" disabled={!(lerNumero(valor) > 0)}>Lançar</button>
              </div>
            </form>
            <p className="gasto-resumo">
              {brl2(total)} de {brl2(limiteSemana)} · {sobra >= 0 ? `sobra ${brl2(sobra)}` : `estourou ${brl2(-sobra)}`}
            </p>
            {da.length > 0 && (
              <ul className="gasto-lista">
                {da.map((g) => (
                  <li key={g.id}>
                    <div className="tx"><div>{g.desc || 'Gasto'}</div></div>
                    <b>{brl2(+g.valor)}</b>
                    <button className="ic" aria-label={`Apagar gasto ${g.desc || brl2(+g.valor)}`} onClick={() => apagar(g)}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </>
  )
}
