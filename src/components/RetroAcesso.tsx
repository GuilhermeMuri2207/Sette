import { useState } from 'react'
import { setDoc } from 'firebase/firestore'
import { auth } from '../firebase'
import { ajustesDoc, useAjustes, useColecao, type Gasto, type Meta } from '../lib/dados'
import { useAreas } from '../lib/areas'
import { useSaude, type Ficha, type Peso, type Treino } from '../lib/saude'
import { MESES_LONGOS, calcularRetro, listarPeriodos, periodoDe, periodoDoAviso, type RetroDados } from '../lib/retro'
import { Retro } from './Retro'

const primeiroNome = () => (auth.currentUser?.displayName ?? '').trim().split(/\s+/)[0] ?? ''

/** Junta tudo que a retrospectiva precisa e devolve a função que calcula um período. */
function useFontes(uid: string) {
  const metas = useColecao<Meta>(uid, 'metas')
  const treinos = useColecao<Treino>(uid, 'treinos')
  const pesos = useColecao<Peso>(uid, 'pesos')
  const fichas = useColecao<Ficha>(uid, 'fichas')
  const gastos = useColecao<Gasto>(uid, 'gastos')
  const { cfg: saude } = useSaude(uid)
  const areas = useAreas()
  const ajustes = useAjustes(uid)
  const calcular = (id: string): RetroDados | null =>
    calcularRetro(id, {
      metas: metas.itens, treinos: treinos.itens, pesos: pesos.itens, fichas: fichas.itens, gastos: gastos.itens, saude,
      areas: areas.da, limiteSemana: ajustes.limiteSemana, gastoAtivo: ajustes.gastoAtivo !== false,
    })
  return { metas, ajustes, calcular, pronto: metas.pronto }
}

function marcarVisto(uid: string, vistos: string[], id: string) {
  if (!vistos.includes(id)) setDoc(ajustesDoc(uid), { retrosVistos: [...vistos, id].slice(-30) }, { merge: true })
}

/** Na aba Ano: a do ano em destaque e os meses em chips. */
export function ListaRetros({ uid }: { uid: string }) {
  const { metas, ajustes, calcular, pronto } = useFontes(uid)
  const [aberta, setAberta] = useState<RetroDados | null>(null)
  if (!pronto) return null
  const periodos = listarPeriodos(metas.itens)
  if (!periodos.length) return null
  const anos = periodos.filter((p) => p.tipo === 'ano')
  const meses = periodos.filter((p) => p.tipo === 'mes')
  const abrir = (id: string) => {
    const d = calcular(id)
    if (!d) return
    marcarVisto(uid, ajustes.retrosVistos ?? [], id)
    setAberta(d)
  }
  const principal = anos[0]
  return (
    <section className="retros">
      <button className="retro-banner" onClick={() => abrir(principal.id)}>
        <span className="mini-sete" aria-hidden>{[40, 62, 50, 78, 92, 70, 100].map((h, k) => <i key={k} style={{ height: h + '%' }} />)}</span>
        <span className="tx">
          <small>Retrospectiva</small>
          <b>Teu {principal.rotulo} em metas</b>
          <em>{principal.completo ? 'Ver agora' : 'Prévia até hoje'} ›</em>
        </span>
      </button>
      <div className="retro-chips" role="list" aria-label="Retrospectivas dos meses">
        {meses.slice(0, 12).map((m) => (
          <button role="listitem" key={m.id} className="chip" onClick={() => abrir(m.id)}>
            {m.rotulo.slice(0, 3)}{m.id.slice(0, 4) !== principal.id ? `/${m.id.slice(2, 4)}` : ''}{!m.completo ? ' · até agora' : ''}
          </button>
        ))}
        {anos.slice(1).map((a) => <button role="listitem" key={a.id} className="chip" onClick={() => abrir(a.id)}>{a.rotulo}</button>)}
      </div>
      {aberta && <Retro dados={aberta} nome={primeiroNome()} onFechar={() => setAberta(null)} />}
    </section>
  )
}

/** Na Semana: aviso nos 7 primeiros dias do mês (mês anterior) e de 31/dez a 7/jan (o ano). */
export function AvisoRetro({ uid }: { uid: string }) {
  const { metas, ajustes, calcular, pronto } = useFontes(uid)
  const [aberta, setAberta] = useState<RetroDados | null>(null)
  const [fechado, setFechado] = useState(false)
  const id = periodoDoAviso()
  if (!id || !pronto || !ajustes.carregado || fechado) return aberta ? <Retro dados={aberta} nome={primeiroNome()} onFechar={() => setAberta(null)} /> : null
  const vistos = ajustes.retrosVistos ?? []
  if (vistos.includes(id) && !aberta) return null
  if (!metas.itens.some((m) => m.semana.startsWith(id))) return null
  const p = periodoDe(id)
  const rotulo = p.tipo === 'ano' ? `de ${p.rotulo}` : `de ${MESES_LONGOS[Number(id.slice(5)) - 1]}`
  return (
    <>
      {!vistos.includes(id) && (
        <div className="aviso-retro">
          <button className="tx" onClick={() => { const d = calcular(id); if (d) { marcarVisto(uid, vistos, id); setAberta(d) } }}>
            <small>Retrospectiva</small>
            <b>Tua retrospectiva {rotulo} tá pronta</b>
            <em>Ver agora ›</em>
          </button>
          <button className="fechar" aria-label="Dispensar aviso da retrospectiva" onClick={() => { setFechado(true); marcarVisto(uid, vistos, id) }}>✕</button>
        </div>
      )}
      {aberta && <Retro dados={aberta} nome={primeiroNome()} onFechar={() => setAberta(null)} />}
    </>
  )
}
