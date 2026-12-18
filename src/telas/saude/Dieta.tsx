import { useEffect, useState, type FormEvent } from 'react'
import { doc, setDoc } from 'firebase/firestore'
import { db } from '../../firebase'
import { somaDias, ymd } from '../../lib/datas'
import { novoId, type DiaDieta, type ItemDieta, type SaudeCfg } from '../../lib/saude'

const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']

/** Dia completo = todos os itens ativos marcados. */
export const diaCompleto = (dia: DiaDieta | undefined, itens: ItemDieta[]) => !!dia && itens.length > 0 && itens.every((i) => dia.itens?.[i.id])

export function Dieta({ uid, semana, cfg, salvarCfg, dias }: {
  uid: string
  semana: string
  cfg: SaudeCfg
  salvarCfg: (m: Partial<SaudeCfg>) => Promise<void>
  dias: DiaDieta[]
}) {
  const [editando, setEditando] = useState(false)
  const [novo, setNovo] = useState('')
  // Marcações otimistas, pra o toque responder na hora
  const [local, setLocal] = useState<Record<string, Record<string, boolean>>>({})
  useEffect(() => setLocal({}), [dias]) // chegou do Firestore: vale o que está lá

  const hoje = ymd(new Date())
  const itens = cfg.checklist.filter((i) => !i.arquivado)
  const datas = DIAS.map((_, k) => somaDias(semana, k))
  const doDia = (data: string): DiaDieta | undefined => {
    const d = dias.find((x) => x.id === data)
    return local[data] ? { id: data, itens: local[data] } : d
  }
  const completos = datas.filter((d) => diaCompleto(doDia(d), itens)).length
  const passados = datas.filter((d) => d <= hoje).length

  function alternar(data: string, id: string) {
    const atual = { ...(doDia(data)?.itens ?? {}) }
    atual[id] = !atual[id]
    setLocal({ ...local, [data]: atual })
    setDoc(doc(db, 'usuarios', uid, 'dieta', data), { itens: atual })
  }

  const mudar = (id: string, m: Partial<ItemDieta>) => salvarCfg({ checklist: cfg.checklist.map((i) => (i.id === id ? { ...i, ...m } : i)) })
  function criar(e: FormEvent) {
    e.preventDefault()
    const t = novo.trim()
    if (!t) return
    salvarCfg({ checklist: [...cfg.checklist, { id: novoId(), texto: t }] })
    setNovo('')
  }

  return (
    <section className="s-bloco">
      <div className="s-cab">
        <h2>Dieta</h2>
        <button className="link" onClick={() => setEditando(!editando)}>{editando ? 'Pronto' : 'Editar itens'}</button>
      </div>

      {editando ? (
        <div className="tipos-edit">
          {itens.map((i) => (
            <div key={i.id} className="tipo-linha">
              <input className="nome" defaultValue={i.texto} maxLength={40} aria-label={`Item ${i.texto}`}
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== i.texto) mudar(i.id, { texto: v }) }} />
              <button className="ic" aria-label={`Tirar ${i.texto}`} onClick={() => mudar(i.id, { arquivado: true })}>✕</button>
            </div>
          ))}
          <form className="linha-form" onSubmit={criar}>
            <input value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Novo item (sem refrigerante…)" aria-label="Novo item da dieta" maxLength={40} />
            <button className="btn">Criar</button>
          </form>
          <p className="nota">Tirar um item não apaga o que já foi marcado nos dias anteriores.</p>
        </div>
      ) : itens.length === 0 ? (
        <p className="nota">Nenhum item no checklist. Toque em "Editar itens" pra criar.</p>
      ) : (
        <>
          <p className="placar-dieta"><b>{completos}</b>/{passados || 7} {completos === 1 ? 'dia completo' : 'dias completos'}{passados < 7 && passados > 0 ? ' até hoje' : ''}</p>
          <div className="grade" role="table" aria-label="Checklist da dieta na semana" style={{ gridTemplateColumns: `minmax(0, 1fr) repeat(7, 38px)` }}>
            <span role="columnheader" />
            {datas.map((d, k) => (
              <span role="columnheader" key={d} className={'gd' + (d === hoje ? ' hoje' : '') + (diaCompleto(doDia(d), itens) ? ' cheio' : '')}>{DIAS[k]}</span>
            ))}
            {itens.map((i) => (
              <div role="row" key={i.id} className="grade-linha">
                <span role="rowheader" className="gi">{i.texto}</span>
                {datas.map((d, k) => {
                  const on = !!doDia(d)?.itens?.[i.id]
                  return (
                    <button role="cell" key={d} className={'gc' + (on ? ' on' : '') + (d === hoje ? ' hoje' : '')} disabled={d > hoje}
                      aria-pressed={on} aria-label={`${i.texto}, ${DIAS[k]}`} onClick={() => alternar(d, i.id)}>
                      {on ? '✓' : ''}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
