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
  const [editando, setEditando] = useState<string | null>(null)
  const [rascunho, setRascunho] = useState('')
  const [comecando, setComecando] = useState(false)

  const daSemana = (s: string) => metas.itens.filter((m) => m.semana === s)
  const ms = useMemo(() => daSemana(semana).sort((a, b) => a.criado - b.criado), [metas.itens, semana])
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
    setTexto('')
    setRepete(false)
    await addDoc(metasRef, { semana, area, texto: t, feito: false, obs: '', origem: '', criado: Date.now() })
    if (repete && !recDe({ area, texto: t })) await addDoc(caminho(uid, 'recorrentes'), { area, texto: t })
  }

  async function alternarRecorrente(m: Meta) {
    const r = recDe(m)
    if (r) {
      await deleteDoc(recDoc(r.id))
      toast('Não repete mais toda semana', () => setDoc(recDoc(r.id), { area: r.area, texto: r.texto }))
    } else {
      await addDoc(caminho(uid, 'recorrentes'), { area: m.area, texto: m.texto })
      toast('Vai repetir toda semana')
    }
  }

  async function apagar(m: Meta) {
    const { id, ...dados } = m
    await deleteDoc(metaDoc(id))
    toast('Meta apagada', () => setDoc(metaDoc(id), dados))
  }

  async function salvarEdicao(m: Meta) {
    const t = rascunho.trim()
    setEditando(null)
    if (!t || t === m.texto) return
    const r = recDe(m)
    await updateDoc(metaDoc(m.id), { texto: t })
    if (r) await updateDoc(recDoc(r.id), { texto: t })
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
      lote.set(doc(metasRef), { semana, area: m.area, texto: m.texto, feito: false, obs: '', origem: 'pendente', criado: t++ })
      n++
    }
    for (const r of recsAtivas) {
      const k = chave(r.area, r.texto)
      if (ja.has(k)) continue
      ja.add(k)
      lote.set(doc(metasRef), { semana, area: r.area, texto: r.texto, feito: false, obs: '', origem: 'recorrente', criado: t++ })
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
              const hoje = ymd(new Date())
              const estado = dia < hoje ? 'foi' : dia === hoje ? 'hoje' : 'vem'
              return (
                <li key={d} className={estado} aria-current={estado === 'hoje' ? 'date' : undefined}>
                  <span>{d}</span>
                  <b>{Number(dia.slice(8))}</b>
                </li>
              )
            })}
          </ol>
        </div>
      </header>

      <main className="largura conteudo">
        {semana === HOJE && metas.pronto && <ResumoSemana uid={uid} metas={metas.itens} />}
        <ResumoSaude uid={uid} semana={semana} />
        {gastoAtivo !== false && <GastoSemana uid={uid} semana={semana} />}

        {areas.pronto && !areas.ativas.length ? (
          <div className="vazio">
            <p>Você ainda não tem nenhuma área ativa. Crie uma pra começar a anotar metas.</p>
            <a className="btn verde" href="#config">Criar área</a>
          </div>
        ) : (
        <form className="nova" onSubmit={adicionar}>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nova meta para esta semana" maxLength={140} />
          <div className="linha">
            <select value={areaSel} onChange={(e) => setArea(e.target.value)} aria-label="Área">
              {areas.ativas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
            <label><input type="checkbox" checked={repete} onChange={(e) => setRepete(e.target.checked)} /> Toda semana</label>
          </div>
          <button className="btn">Adicionar</button>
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

        {ordemAreas(ms.map((m) => m.area)).map(({ id, nome, cor }) => {
          const it = ms.filter((m) => m.area === id)
          if (!it.length) return null
          return (
            <section className="area" key={id}>
              <h2><b style={{ background: cor }} />{nome}<small>{it.filter((m) => m.feito).length}/{it.length}</small></h2>
              <ul>
                {it.map((m) => (
                  <li key={m.id} className={m.feito ? 'ok' : ''}>
                    {editando === m.id ? (
                      <>
                        <span className="ck" />
                        <input
                          className="ed"
                          autoFocus
                          value={rascunho}
                          onChange={(e) => setRascunho(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') salvarEdicao(m)
                            if (e.key === 'Escape') setEditando(null)
                          }}
                          onBlur={() => salvarEdicao(m)}
                          aria-label="Editar meta"
                        />
                      </>
                    ) : (
                      <>
                        <button className="ck" aria-label={m.feito ? 'Desmarcar' : 'Marcar como feita'} onClick={() => updateDoc(metaDoc(m.id), { feito: !m.feito })}>
                          <span>{m.feito ? '✓' : ''}</span>
                        </button>
                        <div className="tx">
                          <div>{m.texto}</div>
                          {m.origem === 'pendente' ? <small className="pend">pendente da semana anterior</small> : m.obs ? <small>{m.obs}</small> : null}
                        </div>
                        <button className={'ic' + (recDe(m) ? ' on' : '')} title={recDe(m) ? 'Repete toda semana' : 'Repetir toda semana'} aria-label="Repetir toda semana" onClick={() => alternarRecorrente(m)}>
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></svg>
                        </button>
                        <button className="ic" aria-label="Editar" onClick={() => { setEditando(m.id); setRascunho(m.texto) }}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
                        </button>
                        <button className="ic" aria-label="Apagar" onClick={() => apagar(m)}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
                        </button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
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
    </>
  )
}
