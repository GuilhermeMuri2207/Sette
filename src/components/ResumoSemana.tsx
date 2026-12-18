import { useState } from 'react'
import { setDoc } from 'firebase/firestore'
import { ajustesDoc, brl2, useAjustes, useColecao, type Gasto, type Meta } from '../lib/dados'
import { useAreas } from '../lib/areas'
import { curta, semanaAtual, somaDias } from '../lib/datas'

const BOA = 0.7 // mesma régua da sequência na Semana

/** Card de segunda: como foi a semana passada. Fica até a pessoa fechar. */
export function ResumoSemana({ uid, metas }: { uid: string; metas: Meta[] }) {
  const ajustes = useAjustes(uid)
  const gastos = useColecao<Gasto>(uid, 'gastos')
  const areas = useAreas()
  const [fechado, setFechado] = useState<string | null>(null)

  const passada = somaDias(semanaAtual(), -7)
  if (!ajustes.carregado || ajustes.resumoVisto === passada || fechado === passada) return null

  const da = (w: string) => metas.filter((m) => m.semana === w)
  const taxa = (ms: Meta[]) => (ms.length ? ms.filter((m) => m.feito).length / ms.length : 0)
  const boa = (w: string) => da(w).length > 0 && taxa(da(w)) >= BOA

  const ms = da(passada)
  if (!ms.length) return null
  const feitas = ms.filter((m) => m.feito).length
  const pct = Math.round(taxa(ms) * 100)

  const antes = da(somaDias(passada, -7))
  const delta = antes.length ? pct - Math.round(taxa(antes) * 100) : null

  // Sequência terminando na semana passada (e a que vinha antes dela, se quebrou)
  const seqAte = (w: string) => { let n = 0; while (boa(w)) { n++; w = somaDias(w, -7) } return n }
  const seq = seqAte(passada)
  const seqAnterior = seq ? 0 : seqAte(somaDias(passada, -7))

  // Áreas com pelo menos 2 metas, pra 1 meta só não decidir a melhor/pior
  const porArea = [...new Set(ms.map((m) => m.area))]
    .map((id) => ({ area: areas.da(id), ms: ms.filter((m) => m.area === id) }))
    .filter((x) => x.ms.length >= 2)
    .map((x) => ({ ...x, t: taxa(x.ms) }))
    .sort((a, b) => b.t - a.t)
  const melhor = porArea[0]
  const pior = porArea.length > 1 && porArea[porArea.length - 1].t < melhor.t ? porArea[porArea.length - 1] : null

  const pendentes = ms.length - feitas
  // Se a semana atual já foi começada, as pendentes já vieram (ou a pessoa escolheu não trazer)
  const jaComecou = da(semanaAtual()).some((m) => m.origem === 'pendente' || m.origem === 'recorrente')
  const gastou = gastos.itens.filter((g) => g.semana === passada).reduce((s, g) => s + (+g.valor || 0), 0)
  const mostraGasto = ajustes.gastoAtivo !== false && gastos.pronto && gastou > 0

  function fechar() {
    setFechado(passada)
    setDoc(ajustesDoc(uid), { resumoVisto: passada }, { merge: true })
  }

  const titulo = pct >= 90 ? 'Semana de respeito.' : pct >= 70 ? 'Semana boa.' : pct >= 40 ? 'Semana mais ou menos.' : 'Semana difícil.'

  return (
    <section className="resumo" aria-label="Resumo da semana passada">
      <div className="resumo-topo">
        <small>{curta(passada)} a {curta(somaDias(passada, 6))}</small>
        <button className="fechar" onClick={fechar} aria-label="Fechar resumo">Fechar</button>
      </div>
      <h2>{titulo}</h2>
      <div className="resumo-placar">
        <b>{feitas}<span>/{ms.length}</span></b>
        <span>
          {pct}% feitas
          {delta !== null && delta !== 0 && <em className={delta > 0 ? 'sobe' : 'desce'}>{delta > 0 ? '▲' : '▼'} {Math.abs(delta)} pts</em>}
          {delta === 0 && <em>igual à anterior</em>}
        </span>
      </div>
      <ul>
        {seq > 0 && <li>🔥 {seq === 1 ? 'Começou uma sequência de semanas boas.' : `${seq} semanas boas seguidas.`}</li>}
        {!seq && seqAnterior >= 2 && <li>A sequência de {seqAnterior} semanas parou aqui. Bora recomeçar.</li>}
        {melhor && <li><i style={{ background: melhor.area.cor }} />Melhor área: <b>{melhor.area.nome}</b> ({Math.round(melhor.t * 100)}%)</li>}
        {pior && <li><i style={{ background: pior.area.cor }} />Ficou pra trás: <b>{pior.area.nome}</b> ({Math.round(pior.t * 100)}%)</li>}
        {pendentes > 0 && <li>{pendentes} {pendentes === 1 ? 'meta ficou pendente' : 'metas ficaram pendentes'}{jaComecou ? '.' : ': dá pra trazer no "Começar semana".'}</li>}
        {mostraGasto && (
          <li>Gasto livre: {brl2(gastou)} de {brl2(ajustes.limiteSemana)}{gastou > ajustes.limiteSemana ? ` (estourou ${brl2(gastou - ajustes.limiteSemana)})` : ''}</li>
        )}
      </ul>
    </section>
  )
}
