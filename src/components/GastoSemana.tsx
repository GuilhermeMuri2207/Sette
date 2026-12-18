import { useState, type FormEvent } from 'react'
import { addDoc, deleteDoc, doc, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { brl2, caminho, useAjustes, useColecao, type Gasto } from '../lib/dados'
import { parse, semanaAtual, somaDias } from '../lib/datas'
import { useToast } from './Toast'

/** Controle do gasto livre da semana: quanto já foi e quanto ainda sobra do limite. */
export function GastoSemana({ uid, semana }: { uid: string; semana: string }) {
  const { limiteSemana } = useAjustes(uid)
  const gastos = useColecao<Gasto>(uid, 'gastos')
  const toast = useToast()
  const [valor, setValor] = useState('')
  const [desc, setDesc] = useState('')
  const [aberto, setAberto] = useState(false)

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
    const v = parseFloat(valor.replace(',', '.'))
    if (!(v > 0)) return
    setValor('')
    setDesc('')
    await addDoc(caminho(uid, 'gastos'), { semana, valor: Math.round(v * 100) / 100, desc: desc.trim(), criado: Date.now() })
  }

  async function apagar(g: Gasto) {
    const { id, ...dados } = g
    const ref = doc(db, 'usuarios', uid, 'gastos', id)
    await deleteDoc(ref)
    toast('Gasto apagado', () => setDoc(ref, dados))
  }

  return (
    <section className={'gasto' + (sobra < 0 ? ' estourou' : '')}>
      <button className="gasto-topo" onClick={() => setAberto(!aberto)} aria-expanded={aberto}>
        <div>
          <h2>Gasto livre</h2>
          <p>
            {brl2(total)} de {brl2(limiteSemana)}
            {sobra >= 0 ? ` · sobra ${brl2(sobra)}${porDia}` : ` · estourou ${brl2(-sobra)}`}
          </p>
        </div>
        <span className="seta" aria-hidden>{aberto ? '▴' : '▾'}</span>
      </button>
      <div className="t"><i style={{ width: p.toFixed(1) + '%' }} /></div>
      {aberto && (
        <>
          <form onSubmit={lancar}>
            <input type="number" inputMode="decimal" step="0.01" min="0" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Valor" aria-label="Valor do gasto" />
            <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Com o quê (opcional)" maxLength={60} aria-label="Descrição do gasto" />
            <button className="btn">Lançar</button>
          </form>
          {da.length > 0 && (
            <ul>
              {da.map((g) => (
                <li key={g.id}>
                  <div className="tx"><div>{g.desc || 'Gasto'}</div></div>
                  <b>{brl2(+g.valor)}</b>
                  <button className="ic" aria-label="Apagar gasto" onClick={() => apagar(g)}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
