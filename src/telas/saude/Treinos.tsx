import { useState, type FormEvent } from 'react'
import { addDoc, deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../../firebase'
import { caminho, lerNumero } from '../../lib/dados'
import { PALETA } from '../../lib/areas'
import { curta, somaDias, ymd } from '../../lib/datas'
import { fmtKg, novoId, type Ficha, type SaudeCfg, type TipoTreino, type Treino } from '../../lib/saude'
import { useToast } from '../../components/Toast'

const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
const diaDaSemana = (semana: string, data: string) => DIAS[Math.round((new Date(data).getTime() - new Date(semana).getTime()) / 864e5)] ?? ''

/** Última carga anotada de um exercício (fora o treino que está sendo editado). */
export function ultimaCarga(treinos: Treino[], exId: string, exceto?: string) {
  const t = treinos
    .filter((x) => x.id !== exceto && x.cargas?.[exId] != null)
    .sort((a, b) => b.data.localeCompare(a.data) || b.criado - a.criado)[0]
  return t ? { kg: t.cargas![exId], data: t.data } : null
}

interface Painel {
  tipo: TipoTreino
  treino: Treino | null // null = novo
  fichaId: string | null
  cargas: Record<string, string>
  data: string
}

export function Treinos({ uid, semana, cfg, salvarCfg, treinos, fichas }: {
  uid: string
  semana: string
  cfg: SaudeCfg
  salvarCfg: (m: Partial<SaudeCfg>) => Promise<void>
  treinos: Treino[]
  fichas: Ficha[]
}) {
  const toast = useToast()
  const hoje = ymd(new Date())
  const fim = somaDias(semana, 6)
  const diaPadrao = hoje >= semana && hoje <= fim ? hoje : semana
  const [dia, setDia] = useState(diaPadrao)
  const [painel, setPainel] = useState<Painel | null>(null)
  const [editandoTipos, setEditandoTipos] = useState(false)

  const diaEfetivo = dia >= semana && dia <= fim ? dia : diaPadrao
  const tipos = cfg.tipos.filter((t) => !t.arquivado)
  const daSemana = treinos.filter((t) => t.data >= semana && t.data <= fim).sort((a, b) => a.data.localeCompare(b.data) || a.criado - b.criado)
  const tipoDe = (id: string) => cfg.tipos.find((t) => t.id === id) ?? { id, nome: id, meta: 0, cor: '#8a91a6' }
  const fichaDe = (id?: string | null) => fichas.find((f) => f.id === id)
  const ref = (id: string) => doc(db, 'usuarios', uid, 'treinos', id)

  async function registrar(tipo: TipoTreino) {
    if (tipo.usaFicha && fichas.length) {
      setPainel({ tipo, treino: null, fichaId: null, cargas: {}, data: diaEfetivo })
      return
    }
    const r = await addDoc(caminho(uid, 'treinos'), { data: diaEfetivo, tipo: tipo.id, fichaId: null, cargas: {}, criado: Date.now() })
    toast(`${tipo.nome} registrado (${diaDaSemana(semana, diaEfetivo)})`, () => deleteDoc(r))
  }

  function abrir(t: Treino) {
    const cargas = Object.fromEntries(Object.entries(t.cargas ?? {}).map(([k, v]) => [k, String(v).replace('.', ',')]))
    setPainel({ tipo: tipoDe(t.tipo), treino: t, fichaId: t.fichaId ?? null, cargas, data: t.data })
  }

  async function salvarPainel(e?: FormEvent) {
    e?.preventDefault()
    if (!painel) return
    const cargas: Record<string, number> = {}
    for (const [k, v] of Object.entries(painel.cargas)) {
      const n = lerNumero(v)
      if (v.trim() && n >= 0) cargas[k] = Math.round(n * 10) / 10
    }
    const dados = { data: painel.data, tipo: painel.tipo.id, fichaId: painel.fichaId, cargas }
    if (painel.treino) {
      await updateDoc(ref(painel.treino.id), dados)
    } else {
      const r = await addDoc(caminho(uid, 'treinos'), { ...dados, criado: Date.now() })
      const f = fichaDe(painel.fichaId)
      toast(`${painel.tipo.nome}${f ? ' · ' + f.nome : ''} registrado`, () => deleteDoc(r))
    }
    setPainel(null)
  }

  async function apagar(t: Treino) {
    const { id, ...dados } = t
    setPainel(null)
    await deleteDoc(ref(id))
    toast('Treino apagado', () => setDoc(ref(id), dados))
  }

  // Edição dos tipos de treino
  const mudarTipo = (id: string, m: Partial<TipoTreino>) => salvarCfg({ tipos: cfg.tipos.map((t) => (t.id === id ? { ...t, ...m } : t)) })
  const [novoTipo, setNovoTipo] = useState('')
  function criarTipo(e: FormEvent) {
    e.preventDefault()
    const n = novoTipo.trim()
    if (!n || cfg.tipos.some((t) => !t.arquivado && t.nome.toLowerCase() === n.toLowerCase())) return
    const usadas = cfg.tipos.map((t) => t.cor)
    salvarCfg({ tipos: [...cfg.tipos, { id: novoId(), nome: n, meta: 1, cor: PALETA.find((c) => !usadas.includes(c)) ?? PALETA[0] }] })
    setNovoTipo('')
  }

  const fichaAtual = painel ? fichaDe(painel.fichaId) : undefined

  return (
    <section className="s-bloco">
      <div className="s-cab">
        <h2>Treinos</h2>
        <button className="link" onClick={() => setEditandoTipos(!editandoTipos)}>{editandoTipos ? 'Pronto' : 'Editar tipos'}</button>
      </div>

      {editandoTipos ? (
        <div className="tipos-edit">
          {tipos.map((t) => (
            <div key={t.id} className="tipo-linha">
              <span className="bolinha" style={{ background: t.cor }} />
              <input className="nome" defaultValue={t.nome} maxLength={24} aria-label={`Nome do treino ${t.nome}`}
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.nome) mudarTipo(t.id, { nome: v }) }} />
              <label className="meta-sem">
                <input type="number" min={0} max={14} value={t.meta} aria-label={`Vezes por semana de ${t.nome}`}
                  onChange={(e) => mudarTipo(t.id, { meta: Math.max(0, Math.min(14, Number(e.target.value) || 0)) })} />
                x/sem
              </label>
              <label className="usa-ficha"><input type="checkbox" checked={!!t.usaFicha} onChange={(e) => mudarTipo(t.id, { usaFicha: e.target.checked })} /> ficha</label>
              <button className="ic" aria-label={`Arquivar ${t.nome}`} onClick={() => mudarTipo(t.id, { arquivado: true })}>✕</button>
            </div>
          ))}
          <form className="linha-form" onSubmit={criarTipo}>
            <input value={novoTipo} onChange={(e) => setNovoTipo(e.target.value)} placeholder="Novo tipo (corrida, natação…)" aria-label="Novo tipo de treino" maxLength={24} />
            <button className="btn">Criar</button>
          </form>
          {cfg.tipos.some((t) => t.arquivado) && (
            <p className="nota">Arquivados: {cfg.tipos.filter((t) => t.arquivado).map((t) => (
              <button key={t.id} className="link" onClick={() => mudarTipo(t.id, { arquivado: false })}>{t.nome} (reativar)</button>
            ))}</p>
          )}
        </div>
      ) : (
        <>
          <div className="placar-tipos">
            {tipos.map((t) => {
              const n = daSemana.filter((x) => x.tipo === t.id).length
              return (
                <div key={t.id} className={'pt' + (t.meta && n >= t.meta ? ' ok' : '')} style={{ ['--c' as string]: t.cor }}>
                  <span>{t.nome}</span>
                  <b>{n}<small>/{t.meta}</small></b>
                  <i aria-hidden>{Array.from({ length: Math.max(t.meta, n) }, (_, k) => <em key={k} className={k < n ? 'on' : ''} />)}</i>
                </div>
              )
            })}
          </div>

          <div className="registrar">
            <label>
              <span>Dia</span>
              <select value={diaEfetivo} onChange={(e) => setDia(e.target.value)} aria-label="Dia do treino">
                {DIAS.map((d, i) => {
                  const data = somaDias(semana, i)
                  return <option key={d} value={data} disabled={data > hoje}>{d} {curta(data)}{data === hoje ? ' (hoje)' : ''}</option>
                })}
              </select>
            </label>
            <div className="botoes-treino">
              {tipos.map((t) => (
                <button key={t.id} className="btn" style={{ ['--cor' as string]: t.cor }} disabled={diaEfetivo > hoje} onClick={() => registrar(t)}>
                  <span>+</span> {t.nome}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {painel && (
        <form className="painel-treino" onSubmit={salvarPainel}>
          <div className="s-cab">
            <h3>{painel.tipo.nome} · {diaDaSemana(semana, painel.data)} {curta(painel.data)}</h3>
            <button type="button" className="link" onClick={() => setPainel(null)}>Cancelar</button>
          </div>
          <p className="nota">Qual ficha hoje?</p>
          <div className="chips">
            {fichas.map((f) => (
              <button type="button" key={f.id} className="chip" aria-pressed={painel.fichaId === f.id} onClick={() => setPainel({ ...painel, fichaId: f.id })}>{f.nome}</button>
            ))}
            <button type="button" className="chip" aria-pressed={!painel.fichaId} onClick={() => setPainel({ ...painel, fichaId: null })}>Sem ficha</button>
          </div>
          {fichaAtual && (
            <ul className="cargas">
              {fichaAtual.exercicios.map((ex) => {
                const ult = ultimaCarga(treinos, ex.id, painel.treino?.id)
                const ref = ult?.kg ?? ex.carga
                return (
                  <li key={ex.id}>
                    <div className="tx">
                      <div>{ex.nome}</div>
                      <small>{ex.series}×{ex.reps}{ref != null ? ` · última: ${fmtKg(ref)}` : ''}</small>
                    </div>
                    <input inputMode="decimal" placeholder={ref != null ? String(ref).replace('.', ',') : 'kg'} aria-label={`Carga de hoje em ${ex.nome}`}
                      value={painel.cargas[ex.id] ?? ''} onChange={(e) => setPainel({ ...painel, cargas: { ...painel.cargas, [ex.id]: e.target.value } })} />
                    <span className="un">kg</span>
                  </li>
                )
              })}
            </ul>
          )}
          {fichaAtual && <p className="nota">Deixou em branco? Não anota carga nesse exercício.</p>}
          <div className="acoes">
            {painel.treino && <button type="button" className="btn claro perigo" onClick={() => apagar(painel.treino!)}>Apagar</button>}
            <button className="btn verde">{painel.treino ? 'Salvar' : 'Registrar treino'}</button>
          </div>
        </form>
      )}

      {daSemana.length > 0 && (
        <ul className="lista-treinos">
          {daSemana.map((t) => {
            const tp = tipoDe(t.tipo)
            const f = fichaDe(t.fichaId)
            const nCargas = Object.keys(t.cargas ?? {}).length
            return (
              <li key={t.id}>
                <span className="dia">{diaDaSemana(semana, t.data)}</span>
                <button className="tx" onClick={() => abrir(t)} aria-label={`Abrir treino de ${tp.nome}`}>
                  <div><i style={{ background: tp.cor }} />{tp.nome}{f ? ` · ${f.nome}` : ''}</div>
                  {nCargas > 0 && <small>{nCargas} {nCargas === 1 ? 'carga anotada' : 'cargas anotadas'}</small>}
                </button>
                <button className="ic" aria-label={`Apagar treino de ${tp.nome}`} onClick={() => apagar(t)}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
