import { useEffect, useRef, useState } from 'react'
import type { Meta } from '../lib/dados'
import { useAreas } from '../lib/areas'

export interface EdicaoMeta {
  texto: string
  dia: string | null
  area: string
  obs: string
  repete: boolean
}

interface Props {
  meta: Meta
  repete: boolean
  opcoesDia: { valor: string; rotulo: string }[]
  onSalvar: (e: EdicaoMeta) => void
  onApagar: () => void
  onFechar: () => void
}

/** Folha que sobe de baixo ao tocar numa meta: editar texto, dia, área, observação e repetição, ou apagar. */
export function FolhaMeta({ meta, repete: repeteInicial, opcoesDia, onSalvar, onApagar, onFechar }: Props) {
  const areas = useAreas()
  const [texto, setTexto] = useState(meta.texto)
  const [dia, setDia] = useState(meta.dia ?? '')
  const [area, setArea] = useState(meta.area)
  const [obs, setObs] = useState(meta.obs ?? '')
  const [repete, setRepete] = useState(repeteInicial)
  const folha = useRef<HTMLDivElement>(null)

  // Esc fecha; o foco vai pra dentro da folha ao abrir
  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === 'Escape' && onFechar()
    addEventListener('keydown', f)
    folha.current?.focus()
    return () => removeEventListener('keydown', f)
  }, [onFechar])

  // A área atual pode estar arquivada: continua aparecendo na lista pra não trocar sem querer
  const opcoesArea = areas.lista.filter((a) => !a.arquivada || a.id === meta.area)
  const cor = areas.da(area).cor

  function salvar() {
    onSalvar({ texto: texto.trim() || meta.texto, dia: dia || null, area, obs: obs.trim(), repete })
  }

  return (
    <div className="folha-fundo" onClick={(e) => e.target === e.currentTarget && onFechar()}>
      <div className="folha" role="dialog" aria-modal="true" aria-label="Editar meta" tabIndex={-1} ref={folha}>
        <div className="folha-pegador" aria-hidden />
        <form onSubmit={(e) => { e.preventDefault(); salvar() }}>
          <label className="campo">
            <span><b style={{ background: cor }} />Meta</span>
            <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={140} aria-label="Texto da meta" />
          </label>
          <div className="duas">
            <label className="campo">
              <span>Dia</span>
              <select value={dia} onChange={(e) => setDia(e.target.value)} aria-label="Dia da meta">
                <option value="">Semana toda</option>
                {opcoesDia.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
              </select>
            </label>
            <label className="campo">
              <span>Área</span>
              <select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Área da meta">
                {opcoesArea.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
              </select>
            </label>
          </div>
          <label className="campo">
            <span>Observação</span>
            <input value={obs} onChange={(e) => setObs(e.target.value)} maxLength={140} placeholder="Opcional" aria-label="Observação" />
          </label>
          <label className="interruptor">
            <input type="checkbox" checked={repete} onChange={(e) => setRepete(e.target.checked)} />
            Repetir toda semana{dia ? ' (no mesmo dia)' : ''}
          </label>
          <div className="folha-botoes">
            <button type="button" className="btn claro perigo" onClick={onApagar}>Apagar</button>
            <button type="button" className="btn claro" onClick={onFechar}>Cancelar</button>
            <button className="btn">Salvar</button>
          </div>
        </form>
      </div>
    </div>
  )
}
