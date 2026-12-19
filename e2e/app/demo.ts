import { seed } from './firebase/firestore'
import { semanaAtual, somaDias } from '/src/lib/datas'
export function demo() {
  const u = 'usuarios/u1/'
  const s = semanaAtual()
  seed(u + 'config/areas', { lista: [
    { id: 'a1', nome: 'Trabalho', cor: '#2f6fe4' }, { id: 'a2', nome: 'Estudos', cor: '#8b5cf6' },
    { id: 'a3', nome: 'Saúde', cor: '#00a862' }, { id: 'a4', nome: 'Casa', cor: '#f08a24' },
    { id: 'a5', nome: 'Finanças', cor: '#0ea5a4' } ] })
  seed(u + 'config/geral', { limiteSemana: 250, gastoAtivo: true })
  const agora: [string, string, boolean, string?][] = [
    ['a1', 'Fechar a apresentação do trimestre', true], ['a1', 'Responder os e-mails pendentes', true], ['a1', 'Revisar o PR do time', false],
    ['a2', 'Terminar o módulo 4 do curso de inglês', true], ['a2', 'Ler 40 páginas', false],
    ['a3', 'Correr 3x', true, 'recorrente'], ['a3', 'Marcar o dentista', false, 'pendente'],
    ['a4', 'Trocar a lâmpada da cozinha', true], ['a5', 'Pagar o cartão', true], ['a5', 'Guardar R$ 200 na reserva', false, 'recorrente'],
  ]
  const dias: Record<number, number> = { 2: 0, 6: 4, 8: 6, 9: 2 } // Revisar o PR: seg (atrasada) · Marcar o dentista: hoje · Pagar o cartão: qua (feita) · Guardar: dom
  agora.forEach(([area, texto, feito, origem], i) => seed(u + 'metas/n' + i, { semana: s, area, texto, feito, obs: '', origem: origem ?? '', criado: i, dia: i in dias ? somaDias(s, dias[i]) : null }))
  // Histórico: 6 semanas, a maioria boa
  const taxas = [[5, 8], [6, 7], [4, 8], [7, 9], [8, 10], [7, 8]]
  taxas.forEach(([f, n], w) => {
    const sem = somaDias(s, -7 * (6 - w))
    for (let i = 0; i < n; i++) seed(u + `metas/h${w}_${i}`, { semana: sem, area: ['a1', 'a2', 'a3', 'a4', 'a5'][i % 5], texto: 'Meta ' + i, feito: i < f, obs: '', origem: '', criado: i })
  })
  seed(u + 'recorrentes/r1', { area: 'a3', texto: 'Correr 3x' })
  seed(u + 'recorrentes/r2', { area: 'a5', texto: 'Guardar R$ 200 na reserva', diaSemana: 6 })
  seed(u + 'anuais/y1', { titulo: 'Reserva de emergência', area: 'a5', alvo: 12000, atual: 4350.5, prazo: '2027-12-01', ordem: 1, nota: '' , unidade: '' })
  seed(u + 'anuais/y2', { titulo: 'Ler livros', area: 'a2', alvo: 12, atual: 3, prazo: '2027-12-01', ordem: 2, nota: 'Um por mês', unidade: 'livros' })
  seed(u + 'anuais/y4', { titulo: 'Braboard pronto pra galera', area: 'a2', alvo: 4, atual: 0, prazo: '2027-07-01', ordem: 0, nota: '1 grupos e jogadores · 2 placar da partida · 3 ranking e sorteador de duplas · 4 no ar com URL', unidade: 'marcos' })
  seed(u + 'anuais/y3', { titulo: 'Meia maratona', area: 'a3', alvo: 21, atual: 21, prazo: '2027-08-01', ordem: 3, nota: '', unidade: 'km' })
  seed(u + 'gastos/p1', { semana: somaDias(s, -7), valor: 268.4, desc: 'Semana passada', criado: 1 })
  seed(u + 'gastos/g1', { semana: s, valor: 42.9, desc: 'Mercado', criado: 1 })
  seed(u + 'gastos/g2', { semana: s, valor: 35, desc: 'Cinema', criado: 2 })
  // Saúde
  seed(u + 'config/saude', { tipos: [{ id: 'academia', nome: 'Academia', meta: 3, cor: '#2546d8', usaFicha: true }, { id: 'futevolei', nome: 'Futevôlei', meta: 3, cor: '#f08a24' }],
    checklist: [{ id: 'dieta', texto: 'Segui a dieta' }, { id: 'agua', texto: '2 L de água' }, { id: 'doce', texto: 'Sem doce' }], pesoAlvo: 76 })
  seed(u + 'fichas/fA', { nome: 'Treino A', ordem: 1, exercicios: [
    { id: 'sup', nome: 'Supino reto', series: 4, reps: '8-10', carga: 30 }, { id: 'rem', nome: 'Remada curvada', series: 4, reps: '10', carga: 25 },
    { id: 'des', nome: 'Desenvolvimento', series: 3, reps: '12', carga: 12 }] })
  seed(u + 'fichas/fB', { nome: 'Treino B', ordem: 2, exercicios: [
    { id: 'aga', nome: 'Agachamento livre', series: 4, reps: '8', carga: 40 }, { id: 'leg', nome: 'Leg press', series: 3, reps: '12', carga: 120 }] })
  const cargasSup = [30, 32, 32, 34, 35, 36, 38]
  cargasSup.forEach((c, i) => seed(u + 'treinos/ha' + i, { data: somaDias(s, -7 * (7 - i) + 1), tipo: 'academia', fichaId: 'fA', cargas: { sup: c, rem: 25 + i * 2 }, criado: i }))
  seed(u + 'treinos/t1', { data: s, tipo: 'academia', fichaId: 'fA', cargas: { sup: 40, rem: 38, des: 14 }, criado: 100 })
  seed(u + 'treinos/t2', { data: somaDias(s, 1), tipo: 'futevolei', fichaId: null, cargas: {}, criado: 101 })
  seed(u + 'treinos/t3', { data: somaDias(s, 2), tipo: 'academia', fichaId: 'fB', cargas: { aga: 50 }, criado: 102 })
  seed(u + 'treinos/t4', { data: somaDias(s, 3), tipo: 'futevolei', fichaId: null, cargas: {}, criado: 103 })
  const marcas = [[1, 1, 1], [1, 1, 0], [1, 1, 1], [0, 1, 1], [1, 1, 1]]
  marcas.forEach((m, i) => seed(u + 'dieta/' + somaDias(s, i), { itens: { dieta: !!m[0], agua: !!m[1], doce: !!m[2] } }))
  const pesos = [84.2, 83.9, 83.1, 83.4, 82.6, 82.0, 81.7, 81.9, 81.2, 80.6, 80.8, 80.1]
  pesos.forEach((kg, i) => seed(u + 'pesos/p' + i, { data: somaDias(s, -7 * (11 - i) + 4), kg, criado: i }))
  // Ano inteiro de histórico (retrospectiva)
  let semente = 42
  const rnd = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647 }
  const areasIds = ['a1', 'a2', 'a3', 'a4', 'a5']
  const forca = { a1: 0.9, a2: 0.78, a3: 0.72, a4: 0.45, a5: 0.7 } as Record<string, number>
  let k = 0, pendLer = 0
  for (let w = '2026-01-05'; w < somaDias(s, -42); w = somaDias(w, 7)) {
    const ruim = rnd() < 0.22
    for (let i = 0; i < 8; i++) {
      const a = areasIds[i % 5]
      seed(u + `metas/y${k++}`, { semana: w, area: a, texto: 'Meta ' + i, feito: rnd() < (ruim ? 0.45 : forca[a] + 0.12), obs: '', origem: '', criado: i, dia: null })
    }
    if (pendLer < 11 && rnd() < 0.35) { pendLer++; seed(u + `metas/y${k++}`, { semana: w, area: 'a2', texto: 'Ler 40 páginas', feito: false, obs: '', origem: 'pendente', criado: 9, dia: null }) }
    const nt = 2 + Math.floor(rnd() * 3)
    for (let t = 0; t < nt; t++) {
      const acad = t < 2
      seed(u + `treinos/y${k++}`, { data: somaDias(w, t * 2), tipo: acad ? 'academia' : 'futevolei', fichaId: acad ? 'fA' : null, cargas: acad ? { sup: 30 + Math.floor((k / 400) * 2) / 1 } : {}, criado: k })
    }
    if (w.slice(8) <= '07') seed(u + `pesos/y${k++}`, { data: somaDias(w, 2), kg: Math.round((85.5 - (k / 4000) * 1) * 10) / 10, criado: k })
  }
}
