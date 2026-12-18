import { useState, type FormEvent } from 'react'
import { addDoc, deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../../firebase'
import { caminho, lerNumero } from '../../lib/dados'
import { curta } from '../../lib/datas'
import { fmtKg, novoId, type Exercicio, type Ficha, type Treino } from '../../lib/saude'
import { useToast } from '../../components/Toast'
import { ultimaCarga } from './Treinos'

interface ExRascunho { id: string; nome: string; series: string; reps: string; carga: string }

function FormFicha({ inicial, sugestao, onSalvar, onCancelar, onApagar }: {
  inicial?: Ficha
  sugestao: string
  onSalvar: (nome: string, exercicios: Exercicio[]) => Promise<void>
  onCancelar: () => void
  onApagar?: () => void
}) {
  const [nome, setNome] = useState(inicial?.nome ?? sugestao)
  const [exs, setExs] = useState<ExRascunho[]>(
    inicial?.exercicios.map((e) => ({ id: e.id, nome: e.nome, series: String(e.series), reps: e.reps, carga: e.carga != null ? String(e.carga).replace('.', ',') : '' })) ??
      [{ id: novoId(), nome: '', series: '3', reps: '10', carga: '' }],
  )
  const [erro, setErro] = useState('')
  const muda = (i: number, m: Partial<ExRascunho>) => setExs(exs.map((e, k) => (k === i ? { ...e, ...m } : e)))

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const validos = exs.filter((x) => x.nome.trim())
    if (!nome.trim()) return setErro('Dá um nome pra ficha.')
    if (!validos.length) return setErro('Coloca pelo menos um exercício.')
    await onSalvar(nome.trim(), validos.map((x) => {
      const c = lerNumero(x.carga)
      return { id: x.id, nome: x.nome.trim(), series: Math.max(1, parseInt(x.series) || 1), reps: x.reps.trim() || '10', carga: x.carga.trim() && c >= 0 ? c : null }
    }))
  }

  return (
    <form className="ficha editando" onSubmit={salvar}>
      <label htmlFor="ficha-nome">Nome da ficha</label>
      <input id="ficha-nome" className="ficha-nome" value={nome} maxLength={30} onChange={(e) => setNome(e.target.value)} />
      <div className="ex-cab" aria-hidden><span>Exercício</span><span>Séries</span><span>Reps</span><span>Carga</span><span /></div>
      {exs.map((x, i) => (
        <div className="ex-linha" key={x.id}>
          <input value={x.nome} placeholder="Supino reto" aria-label={`Exercício ${i + 1}`} onChange={(e) => muda(i, { nome: e.target.value })} />
          <input inputMode="numeric" value={x.series} aria-label={`Séries do exercício ${i + 1}`} onChange={(e) => muda(i, { series: e.target.value })} />
          <input value={x.reps} aria-label={`Repetições do exercício ${i + 1}`} onChange={(e) => muda(i, { reps: e.target.value })} />
          <input inputMode="decimal" value={x.carga} placeholder="kg" aria-label={`Carga inicial do exercício ${i + 1}`} onChange={(e) => muda(i, { carga: e.target.value })} />
          <button type="button" className="ic" aria-label={`Tirar exercício ${i + 1}`} onClick={() => setExs(exs.filter((_, k) => k !== i))}>✕</button>
        </div>
      ))}
      <button type="button" className="btn claro" onClick={() => setExs([...exs, { id: novoId(), nome: '', series: '3', reps: '10', carga: '' }])}>+ Exercício</button>
      {erro && <p className="aviso">{erro}</p>}
      <div className="acoes">
        {onApagar && <button type="button" className="btn claro perigo" onClick={onApagar}>Apagar ficha</button>}
        <button type="button" className="btn claro" onClick={onCancelar}>Cancelar</button>
        <button className="btn verde">Salvar</button>
      </div>
    </form>
  )
}

/** Mini gráfico da carga ao longo do tempo. */
function Linha({ pontos }: { pontos: number[] }) {
  if (pontos.length < 2) return null
  const min = Math.min(...pontos), max = Math.max(...pontos)
  const y = (v: number) => (max === min ? 14 : 26 - ((v - min) / (max - min)) * 24)
  const d = pontos.map((v, i) => `${(i / (pontos.length - 1)) * 118 + 1},${y(v).toFixed(1)}`).join(' ')
  return (
    <svg className="spark" viewBox="0 0 120 28" aria-hidden>
      <polyline points={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export function Fichas({ uid, fichas, treinos }: { uid: string; fichas: Ficha[]; treinos: Treino[] }) {
  const toast = useToast()
  const [editando, setEditando] = useState<string | null>(null) // id, ou 'nova'
  const [aberto, setAberto] = useState<string | null>(null) // exercicio com a evolução aberta
  const lista = fichas.slice().sort((a, b) => a.ordem - b.ordem)
  const ref = (id: string) => doc(db, 'usuarios', uid, 'fichas', id)
  const proxima = 'Treino ' + String.fromCharCode(65 + lista.length) // A, B, C…

  async function criar(nome: string, exercicios: Exercicio[]) {
    await addDoc(caminho(uid, 'fichas'), { nome, exercicios, ordem: Math.max(0, ...lista.map((f) => f.ordem)) + 1 })
    setEditando(null)
  }
  async function salvar(f: Ficha, nome: string, exercicios: Exercicio[]) {
    await updateDoc(ref(f.id), { nome, exercicios })
    setEditando(null)
  }
  async function apagar(f: Ficha) {
    const { id, ...dados } = f
    setEditando(null)
    await deleteDoc(ref(id))
    toast(`${f.nome} apagada`, () => setDoc(ref(id), dados))
  }

  const historico = (exId: string) =>
    treinos.filter((t) => t.cargas?.[exId] != null).sort((a, b) => a.data.localeCompare(b.data) || a.criado - b.criado).map((t) => ({ data: t.data, kg: t.cargas![exId] }))

  return (
    <section className="s-bloco">
      <div className="s-cab">
        <h2>Ficha do personal</h2>
        {editando !== 'nova' && <button className="link" onClick={() => setEditando('nova')}>+ Nova ficha</button>}
      </div>
      {!lista.length && editando !== 'nova' && (
        <p className="nota">Monte as fichas (Treino A, B, C…) e, ao registrar academia, anote a carga de cada exercício pra ver a evolução.</p>
      )}
      {editando === 'nova' && <FormFicha sugestao={proxima} onSalvar={criar} onCancelar={() => setEditando(null)} />}
      {lista.map((f) =>
        editando === f.id ? (
          <FormFicha key={f.id} inicial={f} sugestao={f.nome} onSalvar={(n, e) => salvar(f, n, e)} onCancelar={() => setEditando(null)} onApagar={() => apagar(f)} />
        ) : (
          <details key={f.id} className="ficha">
            <summary>
              <b>{f.nome}</b>
              <span>{f.exercicios.length} {f.exercicios.length === 1 ? 'exercício' : 'exercícios'}</span>
            </summary>
            <ul>
              {f.exercicios.map((ex) => {
                const h = historico(ex.id)
                const ult = ultimaCarga(treinos, ex.id)
                const atual = ult?.kg ?? ex.carga
                const primeira = h[0]?.kg ?? ex.carga
                const ganho = atual != null && primeira != null ? atual - primeira : 0
                return (
                  <li key={ex.id} className="ex">
                    <button className="tx" aria-expanded={aberto === ex.id} onClick={() => setAberto(aberto === ex.id ? null : ex.id)}>
                      <div>{ex.nome}</div>
                      <small>
                        {ex.series}×{ex.reps}
                        {atual != null && ` · ${fmtKg(atual)}`}
                        {ganho > 0 && <em className="sobe"> ▲ {fmtKg(ganho)}</em>}
                      </small>
                    </button>
                    <Linha pontos={h.map((x) => x.kg)} />
                    {aberto === ex.id && (
                      <div className="evolucao">
                        {h.length ? h.slice(-6).reverse().map((x, k) => <span key={k}>{curta(x.data)}: <b>{fmtKg(x.kg)}</b></span>)
                          : <span>Nenhuma carga anotada ainda.</span>}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            <button className="btn claro" onClick={() => setEditando(f.id)}>Editar ficha</button>
          </details>
        ),
      )}
    </section>
  )
}
