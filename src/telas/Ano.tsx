import { useState, type FormEvent } from 'react'
import { addDoc, deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { qtd } from '../lib/formato'
import { brl2, brlc, caminho, lerNumero, useColecao, type Anual } from '../lib/dados'
import { useAreas } from '../lib/areas'
import { MESES, parse } from '../lib/datas'
import { useToast } from '../components/Toast'
import { ListaRetros } from '../components/RetroAcesso'
import { contarTreinos, useSaude, type TipoTreino, type Treino } from '../lib/saude'

type DadosAnual = Omit<Anual, 'id' | 'ordem' | 'arquivada'>

const batida = (a: Anual) => (+a.alvo || 0) > 0 && (+a.atual || 0) >= (+a.alvo || 0)
const textoNum = (n: number | undefined) => (n ? String(n).replace('.', ',') : '')

const Ic = ({ d }: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
)

/** Formulário de criar/editar, no lugar do cartão. */
function FormAnual({ inicial, tiposTreino, onSalvar, onCancelar, onApagar }: {
  inicial?: Anual
  tiposTreino: TipoTreino[]
  onSalvar: (d: DadosAnual) => Promise<void>
  onCancelar: () => void
  onApagar?: () => void
}) {
  const areas = useAreas()
  const [titulo, setTitulo] = useState(inicial?.titulo ?? '')
  const [area, setArea] = useState(inicial?.area ?? areas.ativas[0]?.id ?? '')
  const [tipo, setTipo] = useState<'rs' | 'un'>(inicial?.unidade ? 'un' : 'rs')
  const [unidade, setUnidade] = useState(inicial?.unidade ?? '')
  const [alvo, setAlvo] = useState(textoNum(inicial?.alvo))
  const [atual, setAtual] = useState(textoNum(inicial?.atual))
  const [prazo, setPrazo] = useState(inicial?.prazo?.slice(0, 7) ?? '')
  const [nota, setNota] = useState(inicial?.nota ?? '')
  const [autoTipos, setAutoTipos] = useState<string[] | null>(inicial?.auto?.tipos?.length ? inicial.auto.tipos : null)
  const auto = tipo === 'un' && autoTipos !== null
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  // Área arquivada ainda aparece se for a da meta, pra não trocar sem querer
  const opcoes = areas.ativas.some((a) => a.id === area) || !area ? areas.ativas : [...areas.ativas, areas.da(area)]

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const vAlvo = lerNumero(alvo)
    const vAtual = !auto && atual.trim() ? lerNumero(atual) : 0
    const un = unidade.trim()
    const p = !titulo.trim() ? 'Dá um nome pra meta.'
      : !area ? 'Escolha uma área.'
      : tipo === 'un' && !un ? 'Diga a unidade (livros, km, treinos…).'
      : auto && !autoTipos!.length ? 'Escolha que treinos contam.'
      : !(vAlvo > 0) ? 'O alvo precisa ser maior que zero.'
      : !(vAtual >= 0) ? 'O "já tenho" não pode ser negativo.'
      : ''
    setErro(p)
    if (p) return
    setSalvando(true)
    try {
      await onSalvar({
        titulo: titulo.trim(),
        area,
        alvo: Math.round(vAlvo * 100) / 100,
        atual: Math.round(vAtual * 100) / 100,
        prazo: prazo ? prazo + '-01' : '',
        nota: nota.trim(),
        unidade: tipo === 'un' ? un : '',
        auto: auto ? { tipos: autoTipos! } : null,
      })
    } catch (e) {
      setErro('Não deu pra salvar: ' + (e as Error).message)
      setSalvando(false)
    }
  }

  const id = inicial?.id ?? 'nova'
  return (
    <form className="ano editando" onSubmit={salvar}>
      <h3>{inicial ? 'Editar meta do ano' : 'Nova meta do ano'}</h3>
      <label htmlFor={`t-${id}`}>Meta</label>
      <input id={`t-${id}`} autoFocus value={titulo} maxLength={80} placeholder="Ex.: entrada do carro" onChange={(e) => setTitulo(e.target.value)} />

      <label htmlFor={`a-${id}`}>Área</label>
      <select id={`a-${id}`} value={area} onChange={(e) => setArea(e.target.value)}>
        {opcoes.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
      </select>

      <fieldset className="tipo">
        <legend>Medida</legend>
        <label><input type="radio" name={`tp-${id}`} checked={tipo === 'rs'} onChange={() => setTipo('rs')} /> Dinheiro (R$)</label>
        <label><input type="radio" name={`tp-${id}`} checked={tipo === 'un'} onChange={() => setTipo('un')} /> Quantidade</label>
      </fieldset>
      {tipo === 'un' && <>
        <label htmlFor={`u-${id}`}>Unidade</label>
        <input id={`u-${id}`} value={unidade} maxLength={20} placeholder="livros, km, treinos…" onChange={(e) => setUnidade(e.target.value)} />
        {tiposTreino.length > 0 && <>
          <label className="auto-check">
            <input type="checkbox" checked={autoTipos !== null}
              onChange={(e) => { setAutoTipos(e.target.checked ? tiposTreino.map((t) => t.id) : null); if (e.target.checked && !unidade.trim()) setUnidade('treinos') }} />
            Contar treinos sozinho (aba Saúde)
          </label>
          {autoTipos !== null && (
            <div className="chips" role="group" aria-label="Treinos que contam">
              {tiposTreino.map((t) => {
                const on = autoTipos.includes(t.id)
                return <button type="button" key={t.id} className="chip" aria-pressed={on}
                  onClick={() => setAutoTipos(on ? autoTipos.filter((x) => x !== t.id) : [...autoTipos, t.id])}>{on && '✓ '}{t.nome}</button>
              })}
            </div>
          )}
        </>}
      </>}

      <div className="dupla">
        <div>
          <label htmlFor={`al-${id}`}>Alvo</label>
          <input id={`al-${id}`} inputMode="decimal" value={alvo} placeholder={tipo === 'rs' ? 'R$' : unidade || 'quantos'} onChange={(e) => setAlvo(e.target.value)} />
        </div>
        {!auto && <div>
          <label htmlFor={`at-${id}`}>Já tenho</label>
          <input id={`at-${id}`} inputMode="decimal" value={atual} placeholder="0" onChange={(e) => setAtual(e.target.value)} />
        </div>}
      </div>

      <label htmlFor={`p-${id}`}>Prazo <small>(opcional)</small></label>
      <input id={`p-${id}`} type="month" value={prazo} onChange={(e) => setPrazo(e.target.value)} />

      <label htmlFor={`n-${id}`}>Nota <small>(opcional · um item por linha vira lista)</small></label>
      <textarea id={`n-${id}`} value={nota} maxLength={600} rows={Math.min(6, Math.max(2, nota.split('\n').length + 1))}
        placeholder={'Ex.:\n1 grupos e jogadores\n2 placar da partida'} onChange={(e) => setNota(e.target.value)} />

      {erro && <p className="aviso">{erro}</p>}
      <div className="acoes">
        {onApagar && <button type="button" className="btn claro perigo" onClick={onApagar}>Apagar</button>}
        <button type="button" className="btn claro" onClick={onCancelar}>Cancelar</button>
        <button className="btn verde" disabled={salvando}>Salvar</button>
      </div>
    </form>
  )
}

function Cartao({ uid, a, autoTexto, organizando, podeSubir, podeDescer, onMover, onEditar, onArquivar }: {
  uid: string
  a: Anual
  autoTexto: string
  /** Modo "Organizar": mostra as setas de reordenar no lugar do lápis. */
  organizando: boolean
  podeSubir: boolean
  podeDescer: boolean
  onMover: (dir: -1 | 1) => void
  onEditar: () => void
  onArquivar: () => void
}) {
  const [valor, setValor] = useState('')
  // O campo de somar só aparece quando a pessoa toca em "+ Somar"
  const [somando, setSomando] = useState(false)
  const [detalhes, setDetalhes] = useState(false)
  const toast = useToast()
  const area = useAreas().da(a.area)
  const un = a.unidade
  const fm = (n: number) => (un ? qtd(Math.round(n), un) : brlc(n))
  const alvo = +a.alvo || 0
  const atual = +a.atual || 0
  const p = alvo ? Math.min(100, (atual / alvo) * 100) : 0
  const falta = Math.max(0, alvo - atual)
  const faltam = un && Math.round(falta) === 1 ? 'Falta' : 'Faltam'
  const ok = batida(a)

  // Detalhes organizados em tópicos: quanto falta, prazo e ritmo necessário
  const linhas: [string, string][] = []
  if (!ok) {
    linhas.push([faltam, fm(falta)])
    if (a.prazo) {
      const d = parse(a.prazo)
      const hoje = new Date()
      const meses = (d.getFullYear() - hoje.getFullYear()) * 12 + d.getMonth() - hoje.getMonth() + 1
      const fimPrazo = new Date(d.getFullYear(), d.getMonth() + 1, 0)
      const semanas = Math.ceil((fimPrazo.getTime() - hoje.getTime()) / (7 * 864e5))
      const quando = `${MESES[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`
      linhas.push(['Prazo', meses > 0 ? `${quando} (${meses} ${meses === 1 ? 'mês' : 'meses'})` : `${quando} · já passou`])
      if (meses > 0) {
        linhas.push(['Por mês', un ? `~${qtd(Math.ceil(falta / meses), un)}` : `~${brl2(falta / meses)}`])
        if (!un && semanas > 0) linhas.push(['Por semana', `~${brl2(falta / semanas)}`])
      }
    }
  }
  // Nota com vários itens (uma por linha, ou separados por " · " ou ";") vira lista
  const itensNota = (a.nota ?? '').split(/\n| · |;/).map((x) => x.trim()).filter(Boolean)
  const numerada = itensNota.length > 1 && itensNota.every((x) => /^\d+[.)-]?\s+/.test(x))
  const itensLimpos = (numerada ? itensNota.map((x) => x.replace(/^\d+[.)-]?\s+/, '')) : itensNota).map((x) => x.charAt(0).toUpperCase() + x.slice(1))
  const temDetalhes = linhas.length > 0 || itensNota.length > 0

  async function somar(e: FormEvent) {
    e.preventDefault()
    const v = lerNumero(valor)
    if (!(v > 0)) return
    setValor('')
    setSomando(false)
    const ref = doc(db, 'usuarios', uid, 'anuais', a.id)
    await updateDoc(ref, { atual: Math.round((atual + v) * 100) / 100 })
    toast((un ? `+${qtd(v, un)} em ` : `${brlc(v)} guardado em `) + a.titulo, () => updateDoc(ref, { atual }))
  }

  return (
    <article className={'ano' + (ok ? ' batida' : '')}>
      <div className="top">
        <b style={{ background: area.cor }} />{area.nome}
        <span className="ferramentas">
          {organizando ? (
            <>
              <button className="ic" aria-label={`Subir ${a.titulo}`} disabled={!podeSubir} onClick={() => onMover(-1)}><Ic d="M18 15l-6-6-6 6" /></button>
              <button className="ic" aria-label={`Descer ${a.titulo}`} disabled={!podeDescer} onClick={() => onMover(1)}><Ic d="M6 9l6 6 6-6" /></button>
            </>
          ) : (
            <button className="ic" aria-label={`Editar ${a.titulo}`} onClick={onEditar}><Ic d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4zM12 20h9" /></button>
          )}
        </span>
      </div>
      <h3>{a.titulo}</h3>
      <div className="v">{un ? Math.round(atual) : brlc(atual)} <small>de {fm(alvo)}</small></div>
      <div className="t"><i style={{ width: p.toFixed(1) + '%' }} /></div>
      {ok && <p className="selo">✓ Meta batida!</p>}
      {temDetalhes && (
        <>
          <button className="detalhes" aria-expanded={detalhes} onClick={() => setDetalhes(!detalhes)}>
            {detalhes ? 'Esconder detalhes' : 'Ver detalhes'}
          </button>
          {detalhes && (
            <div className="detalhes-corpo">
              {linhas.length > 0 && (
                <dl>
                  {linhas.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                </dl>
              )}
              {itensLimpos.length === 1 && <p className="nota-ano">{itensLimpos[0]}</p>}
              {itensLimpos.length > 1 && (numerada
                ? <ol className="nota-ano">{itensLimpos.map((x, k) => <li key={k}>{x}</li>)}</ol>
                : <ul className="nota-ano">{itensLimpos.map((x, k) => <li key={k}>{x}</li>)}</ul>)}
            </div>
          )}
        </>
      )}
      {ok ? (
        <button className="btn claro arquivar" onClick={onArquivar}>Arquivar</button>
      ) : a.auto?.tipos?.length ? (
        <p className="auto-info">Conta sozinho: {autoTexto}</p>
      ) : somando ? (
        <form onSubmit={somar}>
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} autoFocus
            onKeyDown={(e) => e.key === 'Escape' && setSomando(false)}
            placeholder={un ? 'Quantos a mais' : 'Valor guardado'} aria-label={`Somar em ${a.titulo}`} />
          <button className="btn">{un ? 'Somar' : 'Guardar'}</button>
        </form>
      ) : (
        <button className="somar" onClick={() => setSomando(true)}>{un ? '+ Somar' : '+ Guardar valor'}</button>
      )}
    </article>
  )
}

export function Ano({ uid }: { uid: string }) {
  const anuaisDoc = useColecao<Anual>(uid, 'anuais')
  const treinos = useColecao<Treino>(uid, 'treinos')
  const { cfg: saude } = useSaude(uid)
  const tiposTreino = saude.tipos.filter((t) => !t.arquivado)
  // Metas automáticas: o atual vem da contagem de treinos no ano do prazo (ou no ano corrente)
  const anuais = {
    ...anuaisDoc,
    itens: anuaisDoc.itens.map((a) =>
      a.auto?.tipos?.length ? { ...a, atual: contarTreinos(treinos.itens, a.auto.tipos, a.prazo ? +a.prazo.slice(0, 4) : new Date().getFullYear()) } : a,
    ),
  }
  const autoTexto = (a: Anual) => (a.auto?.tipos ?? []).map((id) => saude.tipos.find((t) => t.id === id)?.nome ?? id).join(' + ').toLowerCase()
  const toast = useToast()
  const [criando, setCriando] = useState(false)
  const [editando, setEditando] = useState<string | null>(null)
  const [organizando, setOrganizando] = useState(false)

  const porOrdem = anuais.itens.slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0))
  const faltando = porOrdem.filter((a) => !a.arquivada && !batida(a))
  const batidas = porOrdem.filter((a) => !a.arquivada && batida(a))
  const arquivadas = porOrdem.filter((a) => a.arquivada)
  const visiveis = [...faltando, ...batidas]

  const ref = (id: string) => doc(db, 'usuarios', uid, 'anuais', id)
  const proximaOrdem = () => Math.max(0, ...anuais.itens.map((a) => a.ordem || 0)) + 1

  async function criar(d: DadosAnual) {
    await addDoc(caminho(uid, 'anuais'), { ...d, ordem: proximaOrdem() })
    setCriando(false)
    toast('Meta do ano criada')
  }

  async function salvar(a: Anual, d: DadosAnual) {
    await updateDoc(ref(a.id), { ...d })
    setEditando(null)
  }

  /** Troca de lugar com a vizinha do mesmo grupo e regrava a ordem de todo mundo (1, 2, 3…). */
  async function mover(a: Anual, dir: -1 | 1) {
    const grupo = batida(a) ? batidas : faltando
    const vizinha = grupo[grupo.indexOf(a) + dir]
    if (!vizinha) return
    const seq = visiveis.slice()
    const i = seq.indexOf(a)
    const j = seq.indexOf(vizinha)
    ;[seq[i], seq[j]] = [seq[j], seq[i]]
    const lote = writeBatch(db)
    seq.forEach((x, k) => { if (x.ordem !== k + 1) lote.update(ref(x.id), { ordem: k + 1 }) })
    await lote.commit()
  }

  async function arquivar(a: Anual, sim: boolean) {
    await updateDoc(ref(a.id), { arquivada: sim })
    if (sim) toast(`${a.titulo} arquivada`, () => updateDoc(ref(a.id), { arquivada: false }))
  }

  async function apagar(a: Anual) {
    const { id, ...dados } = a
    setEditando(null)
    await deleteDoc(ref(id))
    toast('Meta do ano apagada', () => setDoc(ref(id), dados))
  }

  return (
    <>
      <header className="topo">
        <div className="largura">
          <h1 className="titulo">Metas de {new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0)}</h1>
          <p>As metas grandes. Cada semana leva um pouco mais perto.</p>
        </div>
      </header>
      <main className="largura conteudo">
        <ListaRetros uid={uid} />
        {!criando && (visiveis.length > 0 || arquivadas.length > 0) && (
          <div className="barra-ano">
            {!organizando && <button className="btn nova-anual" onClick={() => { setCriando(true); setEditando(null) }}>+ Nova meta do ano</button>}
            {visiveis.length > 1 && (
              <button className={'btn ' + (organizando ? 'verde' : 'claro')} aria-pressed={organizando}
                onClick={() => { setOrganizando(!organizando); setEditando(null) }}>
                {organizando ? 'Pronto' : 'Organizar'}
              </button>
            )}
          </div>
        )}
        {anuais.pronto && !visiveis.length && !criando && (
          <div className="vazio">
            <p>{arquivadas.length ? 'Todas as metas do ano estão concluídas. Bora pra próxima?' : 'Nenhuma meta do ano ainda. Juntar uma grana, ler uns livros, correr uns km: o que vai ser?'}</p>
            {!arquivadas.length && <button className="btn verde" onClick={() => setCriando(true)}>Criar a primeira</button>}
          </div>
        )}
        <div className="anos">
          {criando && <FormAnual tiposTreino={tiposTreino} onSalvar={criar} onCancelar={() => setCriando(false)} />}
          {visiveis.map((a) => {
            if (editando === a.id) {
              return <FormAnual key={a.id} inicial={a} tiposTreino={tiposTreino} onSalvar={(d) => salvar(a, d)} onCancelar={() => setEditando(null)} onApagar={() => apagar(a)} />
            }
            const grupo = batida(a) ? batidas : faltando
            const i = grupo.indexOf(a)
            return (
              <Cartao key={a.id} uid={uid} a={a} autoTexto={autoTexto(a)} organizando={organizando}
                podeSubir={i > 0} podeDescer={i < grupo.length - 1}
                onMover={(dir) => mover(a, dir)}
                onEditar={() => { setEditando(a.id); setCriando(false) }}
                onArquivar={() => arquivar(a, true)} />
            )
          })}
        </div>

        {arquivadas.length > 0 && (
          <details className="concluidas">
            <summary>Concluídas ({arquivadas.length})</summary>
            <ul>
              {arquivadas.map((a) => (
                <li key={a.id}>
                  <div className="tx">
                    <div>{a.titulo}</div>
                    <small>{a.unidade ? qtd(Math.round(+a.atual || 0), a.unidade) : brlc(+a.atual || 0)}</small>
                  </div>
                  <button className="btn claro" onClick={() => arquivar(a, false)}>Reativar</button>
                  <button className="btn claro perigo" onClick={() => apagar(a)}>Apagar</button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </main>
    </>
  )
}
