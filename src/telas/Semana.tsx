import { useMemo, useState, type FormEvent } from 'react'
import { addDoc, deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { caminho, chave, useAjustes, useColecao, type Area, type Meta, type Recorrente } from '../lib/dados'
import { useAreas } from '../lib/areas'
import { curta, semanaAtual, somaDias, ymd } from '../lib/datas'
import { useToast } from '../components/Toast'
import { GastoSemana } from '../components/GastoSemana'
import { ResumoSemana } from '../components/ResumoSemana'
import { ResumoSaude } from '../components/ResumoSaude'
import { AvisoRetro } from '../components/RetroAcesso'
import { FolhaMeta, type EdicaoMeta } from '../components/FolhaMeta'

const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']

export function Semana({ uid }: { uid: string }) {
  const HOJE = semanaAtual()
  const [semana, setSemana] = useState(HOJE)
  const metas = useColecao<Meta>(uid, 'metas')
  const recs = useColecao<Recorrente>(uid, 'recorrentes')
  const toast = useToast()
  const areas = useAreas()
  const { gastoAtivo } = useAjustes(uid)

  const [texto, setTexto] = useState('')
  const [area, setArea] = useState<Area>('')
  // Área escolhida no select; se sumiu ou foi arquivada, cai na primeira ativa
  const areaSel = areas.ativas.some((a) => a.id === area) ? area : (areas.ativas[0]?.id ?? '')
  const [repete, setRepete] = useState(false)
  const [diaNovo, setDiaNovo] = useState('')
  // Meta aberta na folha de edição (id)
  const [aberta, setAberta] = useState<string | null>(null)
  const [comecando, setComecando] = useState(false)

  const hojeYmd = ymd(new Date())
  const daSemana = (s: string) => metas.itens.filter((m) => m.semana === s)
  // Metas com dia primeiro (na ordem dos dias), depois as da semana toda, cada grupo na ordem de criação
  const ms = useMemo(
    () => daSemana(semana).sort((a, b) => (a.dia ?? '9').localeCompare(b.dia ?? '9') || a.criado - b.criado),
    [metas.itens, semana],
  )
  const diaIndice = (d: string) => Math.round((new Date(d).getTime() - new Date(semana).getTime()) / 864e5)
  const atrasada = (m: Meta) => !!m.dia && !m.feito && m.dia < hojeYmd
  const opcoesDia = DIAS.map((d, i) => ({ valor: somaDias(semana, i), rotulo: `${d} ${Number(somaDias(semana, i).slice(8))}` }))
  const feitas = ms.filter((m) => m.feito).length
  const pct = ms.length ? Math.round((feitas / ms.length) * 100) : 0
  const recDe = (m: { area: string; texto: string }) => recs.itens.find((r) => chave(r.area, r.texto) === chave(m.area, m.texto))

  // Área arquivada não puxa recorrente nem pendente pra semana nova
  const ativa = (id: string) => !areas.da(id).arquivada
  const recsAtivas = recs.itens.filter((r) => ativa(r.area))
  const iniciada = ms.some((m) => m.origem === 'recorrente' || m.origem === 'pendente')
  const pendAnt = daSemana(somaDias(semana, -7)).filter((m) => !m.feito && ativa(m.area))
  const podeComecar = metas.pronto && recs.pronto && !iniciada && pendAnt.length + recsAtivas.length > 0

  // Ordem dos grupos: a ordem das áreas, e no fim qualquer área que não esteja na lista
  const ordemAreas = (ids: Iterable<string>) => {
    const extra = [...new Set(ids)].filter((id) => !areas.lista.some((a) => a.id === id))
    return [...areas.lista.map((a) => a.id), ...extra].map(areas.da)
  }

  const metasRef = caminho(uid, 'metas')
  const metaDoc = (id: string) => doc(db, 'usuarios', uid, 'metas', id)
  const recDoc = (id: string) => doc(db, 'usuarios', uid, 'recorrentes', id)

  async function adicionar(e: FormEvent) {
    e.preventDefault()
    const t = texto.trim()
    const area = areaSel
    if (!t || !area) return
    const dia = diaNovo && diaNovo >= semana && diaNovo <= somaDias(semana, 6) ? diaNovo : null
    setTexto('')
    setRepete(false)
    setDiaNovo('')
    await addDoc(metasRef, { semana, area, texto: t, feito: false, obs: '', origem: '', criado: Date.now(), dia })
    if (repete && !recDe({ area, texto: t })) await addDoc(caminho(uid, 'recorrentes'), { area, texto: t, diaSemana: dia ? diaIndice(dia) : null })
  }

  async function apagar(m: Meta) {
    const { id, ...dados } = m
    setAberta(null)
    await deleteDoc(metaDoc(id))
    toast('Meta apagada', () => setDoc(metaDoc(id), dados))
  }

  /** Salva o que mudou na folha. A recorrente acompanha texto, área e dia; ligar/desligar a repetição cria/apaga. */
  async function salvarFolha(m: Meta, e: EdicaoMeta) {
    setAberta(null)
    const r = recDe(m)
    const ds = e.dia ? diaIndice(e.dia) : null
    if (e.texto !== m.texto || e.dia !== (m.dia ?? null) || e.area !== m.area || e.obs !== (m.obs ?? ''))
      await updateDoc(metaDoc(m.id), { texto: e.texto, dia: e.dia, area: e.area, obs: e.obs })
    if (e.repete && r) {
      if (r.texto !== e.texto || r.area !== e.area || (r.diaSemana ?? null) !== ds)
        await updateDoc(recDoc(r.id), { texto: e.texto, area: e.area, diaSemana: ds })
    } else if (e.repete) {
      await addDoc(caminho(uid, 'recorrentes'), { area: e.area, texto: e.texto, diaSemana: ds })
      toast(ds !== null ? `Vai repetir ${['toda segunda', 'toda terça', 'toda quarta', 'toda quinta', 'toda sexta', 'todo sábado', 'todo domingo'][ds]}` : 'Vai repetir toda semana')
    } else if (r) {
      await deleteDoc(recDoc(r.id))
      toast('Não repete mais toda semana', () => setDoc(recDoc(r.id), { area: r.area, texto: r.texto, diaSemana: r.diaSemana ?? null }))
    }
  }

  async function comecarSemana() {
    setComecando(true)
    const ja = new Set(ms.map((m) => chave(m.area, m.texto)))
    const lote = writeBatch(db)
    let t = Date.now()
    let n = 0
    for (const m of pendAnt) {
      const k = chave(m.area, m.texto)
      if (ja.has(k)) continue
      ja.add(k)
      // Pendente que também é recorrente com dia: entra no dia certo da semana nova
      const r = recsAtivas.find((x) => chave(x.area, x.texto) === k)
      const dia = r?.diaSemana != null && r.diaSemana >= 0 && r.diaSemana <= 6 ? somaDias(semana, r.diaSemana) : null
      lote.set(doc(metasRef), { semana, area: m.area, texto: m.texto, feito: false, obs: '', origem: 'pendente', criado: t++, dia })
      n++
    }
    for (const r of recsAtivas) {
      const k = chave(r.area, r.texto)
      if (ja.has(k)) continue
      ja.add(k)
      const dia = r.diaSemana != null && r.diaSemana >= 0 && r.diaSemana <= 6 ? somaDias(semana, r.diaSemana) : null
      lote.set(doc(metasRef), { semana, area: r.area, texto: r.texto, feito: false, obs: '', origem: 'recorrente', criado: t++, dia })
      n++
    }
    await lote.commit()
    setComecando(false)
    toast(`Semana começada com ${n} ${n === 1 ? 'meta' : 'metas'}`)
  }

  // Histórico das últimas 8 semanas
  const hist = Array.from({ length: 8 }, (_, i) => somaDias(HOJE, -7 * (7 - i)))
    .map((w) => {
      const x = daSemana(w)
      const f = x.filter((m) => m.feito).length
      return { w, f, n: x.length, p: x.length ? (f / x.length) * 100 : 0 }
    })
    .filter((r) => r.n || r.w === HOJE)

  // Sequência: semanas seguidas (antes desta) com 70% ou mais das metas feitas
  let seq = 0
  for (let w = somaDias(HOJE, -7); ; w = somaDias(w, -7)) {
    const x = daSemana(w)
    if (!x.length || x.filter((m) => m.feito).length / x.length < 0.7) break
    seq++
  }

  const rotuloDia = (m: Meta) => {
    const o = opcoesDia.find((x) => x.valor === m.dia)
    if (!o) return ''
    return atrasada(m) ? `atrasada · ${o.rotulo}` : o.valor === hojeYmd ? 'hoje' : o.rotulo
  }

  // Uma meta na lista: o círculo marca, tocar no texto abre a folha com o resto
  const linha = (m: Meta) => {
    const rec = !!recDe(m)
    const temInfo = m.dia || rec || m.origem === 'pendente' || m.obs
    return (
      <li key={m.id} className={(m.feito ? 'ok' : '') + (atrasada(m) ? ' atrasada' : '')}>
        <button className="ck" aria-label={m.feito ? 'Desmarcar' : 'Marcar como feita'} onClick={() => updateDoc(metaDoc(m.id), { feito: !m.feito })}>
          <span>{m.feito ? '✓' : ''}</span>
        </button>
        <button className="tx" onClick={() => setAberta(m.id)}>
          <div>{m.texto}</div>
          {temInfo && (
            <small className="info">
              {m.dia && <span className={'chip-dia' + (atrasada(m) ? ' atr' : m.dia === hojeYmd ? ' hoje' : '')}>{rotuloDia(m)}</span>}
              {rec && (
                <span className="rep" title="Repete toda semana" aria-label="repete toda semana">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></svg>
                </span>
              )}
              {m.origem === 'pendente' ? <span className="pend">da semana anterior</span> : m.obs ? <span>{m.obs}</span> : null}
            </small>
          )}
        </button>
      </li>
    )
  }
  // Pendentes primeiro, feitas no fim (mantendo a ordem de dia/criação dentro de cada grupo)
  const pendentesPrimeiro = (x: Meta[]) => [...x.filter((m) => !m.feito), ...x.filter((m) => m.feito)]
  const metaAberta = aberta ? ms.find((m) => m.id === aberta) : undefined

  // Pra hoje: metas do dia e atrasadas, só olhando a semana atual
  const praHoje = semana === HOJE ? ms.filter((m) => m.dia === hojeYmd || atrasada(m)) : []
  // Quem está no "Pra hoje" não aparece de novo no grupo da área
  const noPraHoje = new Set(praHoje.map((m) => m.id))

  return (
    <>
      <header className="topo">
        <div className="largura">
          <div className="nav-semana">
            <button aria-label="Semana anterior" onClick={() => setSemana(somaDias(semana, -7))}>‹</button>
            <h1>
              {semana === HOJE ? 'Esta semana' : `${curta(semana)} a ${curta(somaDias(semana, 6))}`}
            </h1>
            {semana !== HOJE && (
              <button className="hoje" onClick={() => setSemana(HOJE)}>Hoje</button>
            )}
            <button aria-label="Próxima semana" onClick={() => setSemana(somaDias(semana, 7))}>›</button>
          </div>
          <div className="placar">
            <span className="grande">{feitas}<span className="de">/{ms.length}</span></span>
            <span>{ms.length ? `${pct}% das metas feitas` : 'Nenhuma meta ainda'}</span>
          </div>
          <ol className="regua" aria-label="Dias da semana">
            {DIAS.map((d, i) => {
              const dia = somaDias(semana, i)
              const estado = dia < hojeYmd ? 'foi' : dia === hojeYmd ? 'hoje' : 'vem'
              const doDia = ms.filter((m) => m.dia === dia)
              const atr = doDia.some(atrasada)
              return (
                <li key={d} className={estado} aria-current={estado === 'hoje' ? 'date' : undefined}
                  aria-label={`${d} ${Number(dia.slice(8))}${doDia.length ? `: ${doDia.filter((m) => m.feito).length} de ${doDia.length} metas do dia` : ''}`}>
                  <span>{d}</span>
                  <b>{Number(dia.slice(8))}</b>
                  {doDia.length > 0 && (
                    <i className={'pontos' + (atr ? ' atr' : '')} aria-hidden>
                      {doDia.slice(0, 4).map((m) => <em key={m.id} className={m.feito ? 'on' : ''} />)}
                      {doDia.length > 4 && <small>+{doDia.length - 4}</small>}
                    </i>
                  )}
                </li>
              )
            })}
          </ol>
        </div>
      </header>

      <main className="largura conteudo">
        {semana === HOJE && <AvisoRetro uid={uid} />}
        {semana === HOJE && metas.pronto && <ResumoSemana uid={uid} metas={metas.itens} />}
        <ResumoSaude uid={uid} semana={semana} />
        {gastoAtivo !== false && <GastoSemana uid={uid} semana={semana} />}

        {areas.pronto && !areas.ativas.length ? (
          <div className="vazio">
            <p>Você ainda não tem nenhuma área ativa. Crie uma pra começar a anotar metas.</p>
            <a className="btn verde" href="#config">Criar área</a>
          </div>
        ) : (
        <form className={'nova' + (texto ? ' aberta' : '')} onSubmit={adicionar}>
          <div className="nova-topo">
            <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="+ Nova meta" maxLength={140} aria-label="Nova meta" />
            {texto && <button className="btn">Adicionar</button>}
          </div>
          {texto && (
            <div className="linha">
              <select value={areaSel} onChange={(e) => setArea(e.target.value)} aria-label="Área">
                {areas.ativas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
              </select>
              <select value={diaNovo} onChange={(e) => setDiaNovo(e.target.value)} aria-label="Dia da meta">
                <option value="">Semana toda</option>
                {opcoesDia.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}{o.valor === hojeYmd ? ' (hoje)' : ''}</option>)}
              </select>
              <label><input type="checkbox" checked={repete} onChange={(e) => setRepete(e.target.checked)} /> Toda semana</label>
            </div>
          )}
        </form>
        )}

        {(metas.erro || recs.erro) && <p className="aviso">Erro ao carregar: {metas.erro || recs.erro}</p>}

        {podeComecar && (
          <div className="vazio">
            <p>
              {ms.length > 0 && 'Esta semana já tem metas avulsas. '}
              Começar com {recsAtivas.length} {recsAtivas.length === 1 ? 'meta recorrente' : 'metas recorrentes'} e {pendAnt.length} {pendAnt.length === 1 ? 'pendente' : 'pendentes'} da semana anterior.
            </p>
            <button className="btn verde" disabled={comecando} onClick={comecarSemana}>Começar semana</button>
          </div>
        )}

        {praHoje.length > 0 && (
          <section className="area pra-hoje">
            <h2><b />Pra hoje<small>{praHoje.filter((m) => m.feito).length}/{praHoje.length}</small></h2>
            <ul>{pendentesPrimeiro(praHoje).map(linha)}</ul>
          </section>
        )}

        {ordemAreas(ms.map((m) => m.area)).map(({ id, nome, cor }) => {
          const it = pendentesPrimeiro(ms.filter((m) => m.area === id && !noPraHoje.has(m.id)))
          if (!it.length) return null
          return (
            <section className="area" key={id}>
              <h2><b style={{ background: cor }} />{nome}<small>{it.filter((m) => m.feito).length}/{it.length}</small></h2>
              <ul>{it.map(linha)}</ul>
            </section>
          )
        })}

        <section className="hist">
          <h2>Últimas semanas</h2>
          <p className="seq">
            {seq > 0
              ? `🔥 ${seq} ${seq === 1 ? 'semana boa' : 'semanas boas'} seguidas (70% ou mais)`
              : 'Feche uma semana com 70% ou mais pra começar uma sequência.'}
          </p>
          {hist.map((r) => (
            <div key={r.w} className={'hrow' + (r.w === semana ? ' cur' : '')}>
              <span>{curta(r.w)}</span>
              <div className="t"><i style={{ width: r.p.toFixed(0) + '%' }} /></div>
              <em>{r.f}/{r.n}</em>
            </div>
          ))}
          <div className="por-area">
            {ordemAreas(metas.itens.map((m) => m.area)).map(({ id, nome, cor }) => {
              const ult = hist.slice(-4).map((h) => h.w)
              const x = metas.itens.filter((m) => m.area === id && ult.includes(m.semana))
              if (!x.length) return null
              const f = x.filter((m) => m.feito).length
              return (
                <div key={id} style={{ boxShadow: `inset 4px 0 ${cor}` }}>
                  <b>{Math.round((f / x.length) * 100)}%</b>
                  <span>{nome} · últimas 4 semanas</span>
                </div>
              )
            })}
          </div>
        </section>
      </main>

      {metaAberta && (
        <FolhaMeta
          key={metaAberta.id}
          meta={metaAberta}
          repete={!!recDe(metaAberta)}
          opcoesDia={opcoesDia}
          onSalvar={(e) => salvarFolha(metaAberta, e)}
          onApagar={() => apagar(metaAberta)}
          onFechar={() => setAberta(null)}
        />
      )}
    </>
  )
}
