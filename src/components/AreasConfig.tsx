import { useMemo, useState, type FormEvent } from 'react'
import { useColecao, type Anual, type Meta, type Recorrente } from '../lib/dados'
import { NOME_MAX, PALETA, corLivre, novoIdArea, useAreas, type AreaCfg } from '../lib/areas'
import { useToast } from './Toast'

const Seta = ({ d }: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
)
const IcArquivar = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="5" rx="1" /><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" /><path d="M10 13h4" /></svg>
)

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** Criar, renomear, trocar cor, reordenar e arquivar áreas. */
export function AreasConfig({ uid }: { uid: string }) {
  const { lista, pronto, salvar } = useAreas()
  const toast = useToast()
  const metas = useColecao<Meta>(uid, 'metas')
  const recs = useColecao<Recorrente>(uid, 'recorrentes')
  const anuais = useColecao<Anual>(uid, 'anuais')

  const [nova, setNova] = useState('')
  const [erro, setErro] = useState('')
  const [paletaDe, setPaletaDe] = useState<string | null>(null)
  const [rascunho, setRascunho] = useState<Record<string, string>>({})

  const ativas = lista.filter((a) => !a.arquivada)
  const arquivadas = lista.filter((a) => a.arquivada)
  const carregouUso = metas.pronto && recs.pronto && anuais.pronto

  // Quantas coisas estão ligadas a cada área (pra só deixar apagar área vazia)
  const uso = useMemo(() => {
    const n = new Map<string, number>()
    for (const x of [...metas.itens, ...recs.itens, ...anuais.itens]) n.set(x.area, (n.get(x.area) ?? 0) + 1)
    return n
  }, [metas.itens, recs.itens, anuais.itens])

  const problemaNoNome = (nome: string, exceto?: string) => {
    const t = nome.trim().toLowerCase()
    if (!t) return 'Dá um nome pra área.'
    if (lista.some((a) => a.id !== exceto && a.nome.trim().toLowerCase() === t)) return 'Já existe uma área com esse nome.'
    return ''
  }

  const atualizar = (id: string, mudanca: Partial<AreaCfg>) => salvar(lista.map((a) => (a.id === id ? { ...a, ...mudanca } : a)))

  async function criar(e: FormEvent) {
    e.preventDefault()
    const p = problemaNoNome(nova)
    setErro(p)
    if (p) return
    await salvar([...lista, { id: novoIdArea(), nome: nova.trim(), cor: corLivre(lista) }])
    setNova('')
  }

  async function renomear(a: AreaCfg) {
    const t = (rascunho[a.id] ?? a.nome).trim()
    setRascunho(({ [a.id]: _, ...resto }) => resto)
    if (t === a.nome) return
    const p = problemaNoNome(t, a.id)
    if (p) return toast(p)
    await atualizar(a.id, { nome: t })
  }

  /** Troca de lugar com a vizinha ativa de cima (-1) ou de baixo (+1). */
  async function mover(a: AreaCfg, dir: -1 | 1) {
    const vizinha = ativas[ativas.indexOf(a) + dir]
    if (!vizinha) return
    const nova = lista.slice()
    const i = nova.indexOf(a)
    const j = nova.indexOf(vizinha)
    ;[nova[i], nova[j]] = [nova[j], nova[i]]
    await salvar(nova)
  }

  async function arquivar(a: AreaCfg) {
    const antes = lista
    setPaletaDe(null)
    await atualizar(a.id, { arquivada: true })
    toast(`${a.nome} arquivada`, () => salvar(antes))
  }

  async function apagar(a: AreaCfg) {
    if (!carregouUso || uso.get(a.id)) return
    const antes = lista
    await salvar(lista.filter((x) => x.id !== a.id))
    toast(`${a.nome} apagada`, () => salvar(antes))
  }

  if (!pronto) return <section><h2>Áreas</h2><p>Carregando…</p></section>

  return (
    <section className="areas-cfg">
      <h2>Áreas</h2>
      <p>Como suas metas se agrupam. A ordem aqui é a ordem na semana.</p>

      <ul>
        {ativas.map((a, i) => (
          <li key={a.id} className={paletaDe === a.id ? 'aberta' : ''}>
            <div className="linha-area">
              <button
                className="bolinha"
                style={{ background: a.cor }}
                aria-label={`Trocar cor de ${a.nome}`}
                aria-expanded={paletaDe === a.id}
                onClick={() => setPaletaDe(paletaDe === a.id ? null : a.id)}
              />
              <input
                className="nome"
                value={rascunho[a.id] ?? a.nome}
                maxLength={NOME_MAX}
                aria-label={`Nome da área ${a.nome}`}
                onChange={(e) => setRascunho({ ...rascunho, [a.id]: e.target.value })}
                onBlur={() => renomear(a)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur()
                  if (e.key === 'Escape') {
                    setRascunho(({ [a.id]: _, ...resto }) => resto)
                    setTimeout(() => (e.target as HTMLInputElement).blur())
                  }
                }}
              />
              <button className="ic" aria-label={`Subir ${a.nome}`} disabled={i === 0} onClick={() => mover(a, -1)}><Seta d="M18 15l-6-6-6 6" /></button>
              <button className="ic" aria-label={`Descer ${a.nome}`} disabled={i === ativas.length - 1} onClick={() => mover(a, 1)}><Seta d="M6 9l6 6 6-6" /></button>
              <button className="ic" aria-label={`Arquivar ${a.nome}`} title="Arquivar" onClick={() => arquivar(a)}><IcArquivar /></button>
            </div>
            {paletaDe === a.id && (
              <div className="paleta" role="group" aria-label={`Cores para ${a.nome}`}>
                {PALETA.map((c) => (
                  <button
                    key={c}
                    style={{ background: c }}
                    aria-label={c}
                    aria-pressed={a.cor === c}
                    onClick={() => { atualizar(a.id, { cor: c }); setPaletaDe(null) }}
                  />
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>

      <form className="linha-form nova-area" onSubmit={criar}>
        <input value={nova} maxLength={NOME_MAX} placeholder="Nova área" aria-label="Nome da nova área"
          onChange={(e) => { setNova(e.target.value); setErro('') }} />
        <button className="btn">Criar</button>
      </form>
      {erro && <p className="aviso">{erro}</p>}

      {arquivadas.length > 0 && (
        <details className="arquivadas">
          <summary>Arquivadas ({arquivadas.length})</summary>
          <p>Não aparecem pra metas novas nem puxam recorrentes, mas o histórico continua.</p>
          <ul>
            {arquivadas.map((a) => {
              const n = uso.get(a.id) ?? 0
              return (
                <li key={a.id}>
                  <div className="linha-area">
                    <span className="bolinha" style={{ background: a.cor }} />
                    <div className="nome-arq">
                      <b>{a.nome}</b>
                      <small>{!carregouUso ? '…' : n ? plural(n, 'item ligado', 'itens ligados') : 'Nada ligado'}</small>
                    </div>
                    {carregouUso && !n && <button className="btn claro" onClick={() => apagar(a)}>Apagar</button>}
                    <button className="btn claro" onClick={() => atualizar(a.id, { arquivada: false })}>Reativar</button>
                  </div>
                </li>
              )
            })}
          </ul>
        </details>
      )}
    </section>
  )
}
