// App de teste: o Sette de verdade, com o Firebase trocado pelo falso (ver e2e/vite.config.ts).
// ?demo   → usuária fictícia com um ano de dados
// ?novo   → usuário novo, sem nada (onboarding)
// (nada)  → dados no formato antigo, com as 5 áreas originais (testa a migração)
import { createRoot } from 'react-dom/client'
import App from '/src/App'
import '/src/estilos.css'
import { semanaAtual, somaDias } from '/src/lib/datas'
import { seed } from './firebase/firestore'
import { demo } from './demo'

const s = semanaAtual(), ant = somaDias(s, -7)
const metas: [string, string, string, boolean][] = [
  ['Finanças', 'Lançar gastos no BrFinancas', s, true], ['Finanças', 'Guardar R$ 300', s, false],
  ['Trabalho', 'Fechar bloqueio do Sigfs', s, false], ['Saroma', 'Postar cardápio', s, true],
  ['Vida pessoal', 'Futevôlei sábado', s, false], ['Projetos pessoais', 'Sette v0.3', ant, true], ['Saroma', 'Comprar embalagens', ant, false],
]
const q = location.search
if (q.includes('demo')) demo()
else if (!q.includes('novo')) {
  metas.forEach(([area, texto, semana, feito], i) => seed(`usuarios/u1/metas/m${i}`, { area, texto, semana, feito, obs: '', origem: '', criado: i }))
  seed('usuarios/u1/recorrentes/r1', { area: 'Finanças', texto: 'Lançar gastos no BrFinancas' })
  seed('usuarios/u1/anuais/a1', { titulo: 'Entrada do carro', area: 'Finanças', alvo: 20000, atual: 5000, prazo: '2027-12-01', ordem: 1 })
}
createRoot(document.getElementById('root')!).render(<App />)
