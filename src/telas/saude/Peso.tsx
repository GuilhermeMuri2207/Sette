import { useState, type FormEvent } from 'react'
import { addDoc, deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../../firebase'
import { caminho, lerNumero } from '../../lib/dados'
import { curta, MESES, parse, somaDias, ymd } from '../../lib/datas'
import { fmtKg, type Peso as PesoT, type SaudeCfg } from '../../lib/saude'
import { useToast } from '../../components/Toast'

function Grafico({ pontos, alvo }: { pontos: PesoT[]; alvo: number | null | undefined }) {
  if (!pontos.length) return null
  const W = 360, H = 160, pl = 28, pr = 6, pt = 12, pb = 22
  const t0 = parse(pontos[0].data).getTime()
  const t1 = parse(pontos[pontos.length - 1].data).getTime()
  const vals = pontos.map((p) => p.kg).concat(alvo ? [alvo] : [])
  let min = Math.min(...vals), max = Math.max(...vals)
  if (max - min < 2) { min -= 1; max += 1 }
  const pad = (max - min) * 0.12
  min -= pad; max += pad
  const x = (d: string) => (t1 === t0 ? (pl + W - pr) / 2 : pl + ((parse(d).getTime() - t0) / (t1 - t0)) * (W - pl - pr))
  const y = (v: number) => pt + (1 - (v - min) / (max - min)) * (H - pt - pb)
  const linha = pontos.map((p) => `${x(p.data).toFixed(1)},${y(p.kg).toFixed(1)}`).join(' ')
  const marcas = [min + pad, (min + max) / 2, max - pad]
  const ult = pontos[pontos.length - 1]
  const primeira = parse(pontos[0].data), ultima = parse(ult.data)
  return (
    <svg className="grafico-peso" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`Peso de ${curta(pontos[0].data)} a ${curta(ult.data)}: de ${fmtKg(pontos[0].kg)} para ${fmtKg(ult.kg)}`}>
      {marcas.map((m, k) => (
        <g key={k}>
          <line x1={pl} x2={W - pr} y1={y(m)} y2={y(m)} className="gl" />
          <text x={pl - 6} y={y(m) + 4} textAnchor="end">{m.toFixed(0)}</text>
        </g>
      ))}
      {alvo ? (
        <g className="alvo">
          <line x1={pl} x2={W - pr} y1={y(alvo)} y2={y(alvo)} />
          <text x={W - pr} y={y(alvo) - 6} textAnchor="end">alvo {fmtKg(alvo)}</text>
        </g>
      ) : null}
      {pontos.length > 1 && <polyline points={linha} className="linha" />}
      <circle cx={x(ult.data)} cy={y(ult.kg)} r="4" className="ponto" />
      <text x={pl} y={H - 6}>{MESES[primeira.getMonth()]}/{String(primeira.getFullYear()).slice(2)}</text>
      {pontos.length > 1 && <text x={W - pr} y={H - 6} textAnchor="end">{MESES[ultima.getMonth()]}/{String(ultima.getFullYear()).slice(2)}</text>}
    </svg>
  )
}

export function Peso({ uid, pesos, cfg, salvarCfg }: {
  uid: string
  pesos: PesoT[]
  cfg: SaudeCfg
  salvarCfg: (m: Partial<SaudeCfg>) => Promise<void>
}) {
  const toast = useToast()
  const [valor, setValor] = useState('')
  const [alvo, setAlvo] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const hoje = ymd(new Date())
  const lista = pesos.slice().sort((a, b) => a.data.localeCompare(b.data))
  const ult = lista[lista.length - 1]
  const ref = (id: string) => doc(db, 'usuarios', uid, 'pesos', id)

  // Comparação com ~30 dias atrás: o registro mais recente até essa data
  const base30 = lista.filter((p) => p.data <= somaDias(hoje, -30)).pop()
  const var30 = ult && base30 ? ult.kg - base30.kg : null
  const falta = ult && cfg.pesoAlvo ? ult.kg - cfg.pesoAlvo : null

  async function lancar(e: FormEvent) {
    e.preventDefault()
    const kg = lerNumero(valor)
    if (!(kg > 20 && kg < 400)) return setErro('Confere o valor (em kg).')
    setErro('')
    setValor('')
    const kgR = Math.round(kg * 10) / 10
    const deHoje = lista.find((p) => p.data === hoje)
    if (deHoje) {
      await updateDoc(ref(deHoje.id), { kg: kgR })
      toast(`Peso de hoje atualizado: ${fmtKg(kgR)}`, () => updateDoc(ref(deHoje.id), { kg: deHoje.kg }))
    } else {
      const r = await addDoc(caminho(uid, 'pesos'), { data: hoje, kg: kgR, criado: Date.now() })
      toast(`${fmtKg(kgR)} anotado`, () => deleteDoc(r))
    }
  }

  async function apagar(p: PesoT) {
    const { id, ...dados } = p
    await deleteDoc(ref(id))
    toast('Registro apagado', () => setDoc(ref(id), dados))
  }

  function salvarAlvo(e: FormEvent) {
    e.preventDefault()
    const v = lerNumero(alvo ?? '')
    salvarCfg({ pesoAlvo: alvo?.trim() && v > 20 && v < 400 ? Math.round(v * 10) / 10 : null })
    setAlvo(null)
  }

  const sinal = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmtKg(Math.abs(n))

  return (
    <section className="s-bloco">
      <div className="s-cab"><h2>Peso</h2></div>
      {ult && (
        <div className="peso-resumo">
          <b>{fmtKg(ult.kg)}</b>
          <span>
            em {curta(ult.data)}
            {var30 !== null && ` · ${sinal(var30)} em 30 dias`}
            {falta !== null && (Math.abs(falta) < 0.05 ? ' · no alvo!' : ` · faltam ${fmtKg(Math.abs(falta))} pro alvo`)}
          </span>
        </div>
      )}
      <Grafico pontos={lista} alvo={cfg.pesoAlvo} />
      <form className="linha-form" onSubmit={lancar}>
        <input inputMode="decimal" value={valor} placeholder={ult ? String(ult.kg).replace('.', ',') : 'Ex.: 82,5'}
          aria-label="Peso de hoje em kg" onChange={(e) => setValor(e.target.value)} />
        <span className="prefixo">kg</span>
        <button className="btn">Anotar hoje</button>
      </form>
      {erro && <p className="aviso">{erro}</p>}

      <details className="recolhe-mini">
        <summary>Peso alvo e registros</summary>
        <form className="linha-form" onSubmit={salvarAlvo}>
          <input inputMode="decimal" value={alvo ?? (cfg.pesoAlvo ? String(cfg.pesoAlvo).replace('.', ',') : '')}
            placeholder="Opcional" aria-label="Peso alvo em kg" onChange={(e) => setAlvo(e.target.value)} />
          <span className="prefixo">kg</span>
          <button className="btn claro">Salvar alvo</button>
        </form>
        <ul className="lista-pesos">
          {lista.slice(-8).reverse().map((p) => (
            <li key={p.id}>
              <span>{curta(p.data)}</span>
              <b>{fmtKg(p.kg)}</b>
              <button className="ic" aria-label={`Apagar peso de ${curta(p.data)}`} onClick={() => apagar(p)}>✕</button>
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}
