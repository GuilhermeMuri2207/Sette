import { useColecao } from '../lib/dados'
import { somaDias, ymd } from '../lib/datas'
import { useSaude, type DiaDieta, type Treino } from '../lib/saude'
import { diaCompleto } from '../telas/saude/Dieta'

/** Uma linha na Semana: treinos e dieta da semana, levando pra aba Saúde. Só aparece pra quem usa. */
export function ResumoSaude({ uid, semana }: { uid: string; semana: string }) {
  const { cfg } = useSaude(uid)
  const treinos = useColecao<Treino>(uid, 'treinos')
  const dieta = useColecao<DiaDieta>(uid, 'dieta')
  if (!treinos.itens.length && !dieta.itens.length) return null

  const fim = somaDias(semana, 6)
  const tipos = cfg.tipos.filter((t) => !t.arquivado)
  const feitos = tipos.reduce((s, t) => s + Math.min(t.meta, treinos.itens.filter((x) => x.tipo === t.id && x.data >= semana && x.data <= fim).length), 0)
  const meta = tipos.reduce((s, t) => s + t.meta, 0)
  const itens = cfg.checklist.filter((i) => !i.arquivado)
  const hoje = ymd(new Date())
  const datas = Array.from({ length: 7 }, (_, k) => somaDias(semana, k)).filter((d) => d <= hoje)
  const completos = datas.filter((d) => diaCompleto(dieta.itens.find((x) => x.id === d), itens)).length

  return (
    <a className="resumo-saude" href="#saude">
      <span>Saúde</span>
      {meta > 0 && <b>Treinos {feitos}/{meta}</b>}
      {itens.length > 0 && datas.length > 0 && <b>Dieta {completos}/{datas.length} {datas.length === 1 ? 'dia' : 'dias'}</b>}
      <i aria-hidden>›</i>
    </a>
  )
}
