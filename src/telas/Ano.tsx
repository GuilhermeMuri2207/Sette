import { useState, type FormEvent } from 'react'
import { doc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { brl, useColecao, type Anual } from '../lib/dados'
import { useAreas } from '../lib/areas'
import { MESES, parse } from '../lib/datas'
import { useToast } from '../components/Toast'

function Cartao({ uid, a }: { uid: string; a: Anual }) {
  const [valor, setValor] = useState('')
  const toast = useToast()
  const area = useAreas().da(a.area)
  const un = a.unidade
  const fm = (n: number) => (un ? `${Math.round(n)} ${un}` : brl(n))
  const alvo = +a.alvo || 0
  const atual = +a.atual || 0
  const p = alvo ? Math.min(100, (atual / alvo) * 100) : 0
  const falta = Math.max(0, alvo - atual)

  let info = ''
  if (a.prazo) {
    const d = parse(a.prazo)
    const hoje = new Date()
    const meses = (d.getFullYear() - hoje.getFullYear()) * 12 + d.getMonth() - hoje.getMonth() + 1
    const fimPrazo = new Date(d.getFullYear(), d.getMonth() + 1, 0)
    const semanas = Math.ceil((fimPrazo.getTime() - hoje.getTime()) / (7 * 864e5))
    info =
      falta <= 0
        ? 'Meta batida!'
        : `Faltam ${fm(falta)} · até ${MESES[d.getMonth()]}/${String(d.getFullYear()).slice(2)}` +
          (meses > 0 ? ` · ~${un ? Math.ceil(falta / meses) + ' ' + un : brl(falta / meses)}/mês` : '') +
          (!un && semanas > 0 ? ` · ~${brl(falta / semanas)}/semana` : '')
  }

  async function somar(e: FormEvent) {
    e.preventDefault()
    const v = parseFloat(valor.replace(',', '.'))
    if (!(v > 0)) return
    setValor('')
    const ref = doc(db, 'usuarios', uid, 'anuais', a.id)
    await updateDoc(ref, { atual: Math.round((atual + v) * 100) / 100 })
    toast((un ? `${v} ${un} somadas em ` : `${brl(v)} guardado em `) + a.titulo, () => updateDoc(ref, { atual }))
  }

  return (
    <article className="ano">
      <div className="top"><b style={{ background: area.cor }} />{area.nome}</div>
      <h3>{a.titulo}</h3>
      <div className="v">{un ? Math.round(atual) : brl(atual)} <small>de {fm(alvo)}</small></div>
      <div className="t"><i style={{ width: p.toFixed(1) + '%' }} /></div>
      <p>{info}</p>
      {a.nota && <p>{a.nota}</p>}
      <form onSubmit={somar}>
        <input type="number" inputMode="decimal" step="0.01" min="0" value={valor} onChange={(e) => setValor(e.target.value)}
          placeholder={un ? 'Quantos a mais' : 'Valor guardado'} aria-label={`Somar em ${a.titulo}`} />
        <button className="btn">{un ? 'Somar' : 'Guardar'}</button>
      </form>
    </article>
  )
}

export function Ano({ uid }: { uid: string }) {
  const anuais = useColecao<Anual>(uid, 'anuais')
  const lista = anuais.itens.slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0))
  return (
    <>
      <header className="topo">
        <div className="largura">
          <h1 className="titulo">Metas de {new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0)}</h1>
          <p>As metas grandes. Cada semana leva um pouco mais perto.</p>
        </div>
      </header>
      <main className="largura conteudo">
        {anuais.pronto && !lista.length && (
          <div className="vazio"><p>Nenhuma meta do ano ainda. Importe os dados em Config.</p></div>
        )}
        <div className="anos">
          {lista.map((a) => <Cartao key={a.id} uid={uid} a={a} />)}
        </div>
      </main>
    </>
  )
}
