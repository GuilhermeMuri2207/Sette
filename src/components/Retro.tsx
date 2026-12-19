import { useEffect, useRef, useState, type ReactNode } from 'react'
import { fmtKg } from '../lib/saude'
import type { RetroDados } from '../lib/retro'

const DURACAO = 6000
const semMovimento = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Número que conta de 0 até o valor quando o card aparece. */
function Conta({ valor, ativo }: { valor: number; ativo: boolean }) {
  const [n, setN] = useState(semMovimento() ? valor : 0)
  useEffect(() => {
    if (!ativo || semMovimento()) { setN(valor); return }
    let raf = 0
    const t0 = performance.now()
    const passo = (t: number) => {
      const k = Math.min(1, (t - t0) / 900)
      setN(Math.round(valor * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(passo)
    }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [valor, ativo])
  return <>{n}</>
}

const meuPeriodo = (d: RetroDados) => (d.periodo.tipo === 'ano' ? `Meu ${d.periodo.rotulo}` : `Meu ${d.periodo.rotulo}`)

/** Imagem 1080×1920 do resumo, desenhada no canvas (funciona igual em qualquer navegador). */
async function gerarImagem(d: RetroDados): Promise<Blob | null> {
  try {
    await Promise.all([document.fonts.load('800 100px "Bricolage Grotesque"'), document.fonts.load('600 40px "Instrument Sans"')])
  } catch { /* segue com a fonte que tiver */ }
  const W = 1080, H = 1920
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')
  if (!g) return null
  const fundo = g.createRadialGradient(W, 0, 0, W, 0, H * 1.1)
  fundo.addColorStop(0, '#2546d8'); fundo.addColorStop(0.6, '#10162b'); fundo.addColorStop(1, '#0b1022')
  g.fillStyle = fundo; g.fillRect(0, 0, W, H)
  const disp = (px: number) => `800 ${px}px "Bricolage Grotesque", system-ui, sans-serif`
  const txt = (px: number, peso = 600) => `${peso} ${px}px "Instrument Sans", system-ui, sans-serif`
  g.fillStyle = '#fff'
  g.font = disp(46); g.globalAlpha = 0.85; g.fillText('Sette', 90, 170)
  g.fillStyle = '#7b93ff'; g.fillRect(250, 152, 60, 8); g.fillStyle = '#fff'
  g.fillText(d.periodo.rotulo, 340, 170); g.globalAlpha = 1
  g.font = disp(150); g.fillText(meuPeriodo(d), 86, 440)
  g.font = disp(150); g.fillText('no Sette.', 86, 600)
  const caixas: [string, string][] = [
    [`${d.semanas.boas}`, d.periodo.tipo === 'ano' ? `semanas boas de ${d.semanas.total}` : `de ${d.semanas.total} semanas boas`],
    [`${d.semanas.pct}%`, 'das metas feitas'],
    [`${d.semanas.feitas}`, 'metas riscadas'],
    d.saude?.treinos ? [`${d.saude.treinos}`, 'treinos'] : [`${d.semanas.seq}`, 'maior sequência'],
  ]
  caixas.forEach(([n, r], i) => {
    const x = 90 + (i % 2) * 460, y = 760 + Math.floor(i / 2) * 360
    g.fillStyle = 'rgba(255,255,255,0.09)'
    g.beginPath(); g.roundRect(x, y, 440, 330, 40); g.fill()
    const grad = g.createLinearGradient(0, y + 60, 0, y + 220)
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#b9c6ff')
    g.fillStyle = grad; g.font = disp(n.length > 4 ? 120 : 150); g.fillText(n, x + 44, y + 210)
    g.fillStyle = 'rgba(255,255,255,0.78)'; g.font = txt(36); g.fillText(r, x + 46, y + 280)
  })
  if (d.areas[0]) {
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = txt(44, 400); g.fillText('Área mais forte:', 90, 1560)
    g.fillStyle = '#fff'; g.font = disp(60); g.fillText(d.areas[0].nome, 90, 1640)
  }
  g.fillStyle = 'rgba(255,255,255,0.6)'; g.font = txt(36); g.fillText('usesette.web.app', 90, 1800)
  return new Promise((ok) => c.toBlob((b) => ok(b), 'image/png'))
}

interface Card { cls?: string; conteudo: (ativo: boolean) => ReactNode }

function montarCards(d: RetroDados, nome: string, onCompartilhar: () => void, compartilhando: boolean): Card[] {
  const ano = d.periodo.tipo === 'ano'
  const s = d.semanas
  const cards: Card[] = []
  const alturas = [40, 62, 50, 78, 92, 70, 100]
  cards.push({
    cls: 'capa',
    conteudo: () => (
      <>
        <div className="sete" aria-hidden>{alturas.map((h, k) => <i key={k} style={{ height: h + '%', animationDelay: k * 60 + 'ms' }} />)}</div>
        <div className="baixo">
          <h1>{ano ? <>Teu ano<br />em metas.</> : <>Teu {d.periodo.rotulo}<br />em metas.</>}</h1>
          <p>{nome ? nome + ' · ' : ''}retrospectiva {ano ? d.periodo.rotulo : `de ${d.periodo.rotulo}`}{!d.periodo.completo ? ' (até agora)' : ''}</p>
        </div>
      </>
    ),
  })
  cards.push({
    conteudo: (a) => (
      <>
        <p className="kicker">Tu fechou</p>
        <div className="gigante"><Conta valor={s.boas} ativo={a} /></div>
        <p className="sub">{s.boas === 1 ? 'semana boa' : 'semanas boas'} de {s.total}, com {s.pct}% das metas feitas
          {s.deltaPct !== null && s.deltaPct !== 0 && <> ({s.deltaPct > 0 ? '+' : ''}{s.deltaPct} pts)</>}</p>
        <div className={'grade' + (ano ? '' : ' grande')}>{s.grade.map((b, k) => <i key={k} className={b ? 'on' : ''} />)}</div>
        {s.seq >= 2 && <p className="pilula">🔥 maior sequência: {s.seq} semanas</p>}
      </>
    ),
  })
  if (d.areas.length) {
    const forte = d.areas[0]
    cards.push({
      cls: 'cob',
      conteudo: () => (
        <>
          <p className="kicker">Tua área mais forte</p>
          <h2>{forte.nome}</h2>
          <p className="sub">{forte.pct}% das metas feitas</p>
          {d.areas.length > 1 && (
            <div className="barras">
              {d.areas.slice(0, 6).map((x) => (
                <div className="b" key={x.nome}><span>{x.nome}</span><div className="t"><i style={{ width: x.pct + '%' }} /></div><em>{x.pct}%</em></div>
              ))}
            </div>
          )}
        </>
      ),
    })
  }
  if (d.saude && (d.saude.treinos > 0 || d.saude.peso)) {
    const sd = d.saude
    cards.push({
      conteudo: (a) => (
        <>
          {sd.treinos > 0 ? (
            <>
              <p className="kicker">Tu treinou</p>
              <div className="gigante"><Conta valor={sd.treinos} ativo={a} /></div>
              <p className="sub">{sd.treinos === 1 ? 'vez' : 'vezes'}{sd.porTipo.length > 1 ? `: ${sd.porTipo.map((t) => `${t.n} de ${t.nome.toLowerCase()}`).join(', ')}` : ''}</p>
            </>
          ) : (
            <p className="kicker">Teu peso</p>
          )}
          <div className="cards2">
            {sd.exercicio && <div><small>{sd.exercicio.nome.toLowerCase()}</small><b>{fmtKg(sd.exercicio.para)}</b><em>+{fmtKg(sd.exercicio.para - sd.exercicio.de)}</em></div>}
            {sd.peso && <div><small>peso</small><b>{sd.peso.para.toLocaleString('pt-BR')}</b><em>{sd.peso.para - sd.peso.de > 0 ? '+' : '−'}{fmtKg(Math.abs(sd.peso.para - sd.peso.de))}</em></div>}
          </div>
        </>
      ),
    })
  }
  if (ano && d.teimosa) {
    const t = d.teimosa
    cards.push({
      cls: 'laranja',
      conteudo: (a) => (
        <>
          <p className="kicker">A meta que mais voltou</p>
          <h2 className="aspas">{t.texto}</h2>
          <div className="gigante"><Conta valor={t.vezes} ativo={a} />×</div>
          <p className="sub">pendente. Tá na hora, hein?</p>
        </>
      ),
    })
  }
  cards.push({
    cls: 'final',
    conteudo: () => (
      <>
        <h2>{meuPeriodo(d)}<br />no Sette.</h2>
        <div className="grid2">
          <div><b>{s.boas}</b><span>{ano ? `semanas boas de ${s.total}` : `de ${s.total} semanas boas`}</span></div>
          <div><b>{s.pct}%</b><span>das metas feitas</span></div>
          <div><b>{s.feitas}</b><span>metas riscadas</span></div>
          {d.saude?.treinos ? <div><b>{d.saude.treinos}</b><span>treinos</span></div> : <div><b>{s.seq}</b><span>maior sequência</span></div>}
        </div>
        {d.areas[0] && <p className="sub">Área mais forte: <b>{d.areas[0].nome}</b></p>}
        {d.gasto && <p className="sub">Gasto livre no limite em {d.gasto.noLimite} de {d.gasto.comGasto} semanas</p>}
        <button className="compartilhar" onClick={(e) => { e.stopPropagation(); onCompartilhar() }} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} disabled={compartilhando}>
          {compartilhando ? 'Gerando imagem…' : 'Compartilhar'}
        </button>
        <p className="url">usesette.web.app</p>
      </>
    ),
  })
  return cards
}

export function Retro({ dados, nome, onFechar }: { dados: RetroDados; nome: string; onFechar: () => void }) {
  const [i, setI] = useState(0)
  const [pausado, setPausado] = useState(false)
  const [compartilhando, setCompartilhando] = useState(false)
  const toque = useRef({ t: 0, x: 0 })

  async function compartilhar() {
    setCompartilhando(true)
    setPausado(true)
    try {
      const blob = await gerarImagem(dados)
      if (!blob) return
      const arquivo = new File([blob], `sette-retrospectiva-${dados.periodo.id}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo], title: `${meuPeriodo(dados)} no Sette` }).catch(() => {})
      } else {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url; a.download = arquivo.name; a.click()
        setTimeout(() => URL.revokeObjectURL(url), 5000)
      }
    } finally {
      setCompartilhando(false)
    }
  }

  const cards = montarCards(dados, nome, compartilhar, compartilhando)
  const ultimo = i === cards.length - 1
  const ir = (k: number) => setI(Math.max(0, Math.min(cards.length - 1, k)))

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar()
      if (e.key === 'ArrowRight') ir(i + 1)
      if (e.key === 'ArrowLeft') ir(i - 1)
    }
    addEventListener('keydown', tecla)
    const rolagem = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { removeEventListener('keydown', tecla); document.body.style.overflow = rolagem }
  })

  const c = cards[i]
  return (
    <div className="retro" role="dialog" aria-modal="true" aria-label={`Retrospectiva de ${dados.periodo.rotulo}`}>
      <div className={'retro-card ' + (c.cls ?? '')}
        onPointerDown={(e) => { toque.current = { t: Date.now(), x: e.clientX }; setPausado(true) }}
        onPointerUp={(e) => {
          setPausado(false)
          if (Date.now() - toque.current.t > 300) return // segurou: só pausou
          const largura = e.currentTarget.getBoundingClientRect().width
          ir(e.clientX - e.currentTarget.getBoundingClientRect().left < largura * 0.3 ? i - 1 : i + 1)
        }}
        onPointerCancel={() => setPausado(false)}>
        <div className="progresso" aria-hidden>
          {cards.map((_, k) => (
            <span key={k}>
              <i key={k === i ? 'a' + i : 'p' + k} className={k < i ? 'cheio' : k === i && !ultimo ? 'rodando' : k === i ? 'cheio' : ''}
                style={{ animationDuration: DURACAO + 'ms', animationPlayState: pausado ? 'paused' : 'running' }}
                onAnimationEnd={() => ir(i + 1)} />
            </span>
          ))}
        </div>
        <div className="retro-topo">
          <div className="marca">Sette<i />{dados.periodo.rotulo}</div>
          <button className="fechar" aria-label="Fechar retrospectiva" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onClick={onFechar}>✕</button>
        </div>
        <div className="retro-conteudo" key={i}>{c.conteudo(true)}</div>
        <span className="sr-only" aria-live="polite">Card {i + 1} de {cards.length}</span>
      </div>
    </div>
  )
}
