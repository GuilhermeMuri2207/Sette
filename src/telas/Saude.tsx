import { useState } from 'react'
import { useColecao } from '../lib/dados'
import { curta, semanaAtual, somaDias } from '../lib/datas'
import { useSaude, type DiaDieta, type Ficha, type Peso as PesoT, type Treino } from '../lib/saude'
import { Treinos } from './saude/Treinos'
import { Fichas } from './saude/Fichas'
import { Dieta } from './saude/Dieta'
import { Peso } from './saude/Peso'

export function Saude({ uid }: { uid: string }) {
  const HOJE = semanaAtual()
  const [semana, setSemana] = useState(HOJE)
  const { cfg, salvar } = useSaude(uid)
  const treinos = useColecao<Treino>(uid, 'treinos')
  const fichas = useColecao<Ficha>(uid, 'fichas')
  const dieta = useColecao<DiaDieta>(uid, 'dieta')
  const pesos = useColecao<PesoT>(uid, 'pesos')

  return (
    <>
      <header className="topo">
        <div className="largura">
          <h1 className="titulo">Saúde</h1>
          <div className="nav-semana">
            <button aria-label="Semana anterior" onClick={() => setSemana(somaDias(semana, -7))}>‹</button>
            <h1>{semana === HOJE ? 'Esta semana' : `${curta(semana)} a ${curta(somaDias(semana, 6))}`}</h1>
            {semana !== HOJE && <button className="hoje" onClick={() => setSemana(HOJE)}>Hoje</button>}
            <button aria-label="Próxima semana" disabled={semana >= HOJE} onClick={() => setSemana(somaDias(semana, 7))}>›</button>
          </div>
        </div>
      </header>
      <main className="largura conteudo saude">
        {(treinos.erro || dieta.erro) && <p className="aviso">Erro ao carregar: {treinos.erro || dieta.erro}</p>}
        <Treinos key={'t' + semana} uid={uid} semana={semana} cfg={cfg} salvarCfg={salvar} treinos={treinos.itens} fichas={fichas.itens} />
        <Dieta uid={uid} semana={semana} cfg={cfg} salvarCfg={salvar} dias={dieta.itens} />
        <Peso uid={uid} pesos={pesos.itens} cfg={cfg} salvarCfg={salvar} />
        <Fichas uid={uid} fichas={fichas.itens} treinos={treinos.itens} />
      </main>
    </>
  )
}
