import { abrirAba, colecao, documento, expect, test } from './base'

test('treino rápido, ficha com cargas, dieta, peso e tipos', async ({ page }) => {
  await page.goto('/')
  await abrirAba(page, 'Saúde')
  await expect(page.locator('.pt')).toHaveText([/Academia\s*0\/3/, /Futevôlei\s*0\/3/])

  // Ficha do personal
  await page.getByRole('button', { name: '+ Nova ficha' }).click()
  await page.getByLabel('Exercício 1', { exact: true }).fill('Supino')
  await page.getByLabel('Carga inicial do exercício 1').fill('40')
  await page.getByRole('button', { name: '+ Exercício' }).click()
  await page.getByLabel('Exercício 2', { exact: true }).fill('Agachamento')
  await page.getByLabel('Repetições do exercício 2').fill('8-10')
  await page.locator('.ficha.editando').getByRole('button', { name: 'Salvar' }).click()
  await expect.poll(async () => (await colecao(page, 'fichas'))[0]?.exercicios.map((e: any) => [e.nome, e.series, e.reps, e.carga]))
    .toEqual([['Supino', 3, '10', 40], ['Agachamento', 3, '8-10', null]])

  // Treino rápido (sem ficha): um toque e pronto
  await page.getByRole('button', { name: '+ Futevôlei' }).click()
  await expect.poll(async () => (await colecao(page, 'treinos')).map((t: any) => t.tipo)).toEqual(['futevolei'])

  // Academia com ficha: mostra a última carga e anota a de hoje
  await page.getByRole('button', { name: '+ Academia' }).click()
  await page.locator('.painel-treino').getByRole('button', { name: 'Treino A' }).click()
  await expect(page.locator('.cargas li').first()).toContainText('última: 40 kg')
  await page.getByLabel('Carga de hoje em Supino').fill('42,5')
  await page.getByRole('button', { name: 'Registrar treino' }).click()
  await expect(page.locator('.pt')).toHaveText([/Academia\s*1\/3/, /Futevôlei\s*1\/3/])
  const academia = (await colecao(page, 'treinos')).find((t: any) => t.tipo === 'academia')
  expect(Object.values(academia.cargas)).toEqual([42.5])

  // Editando o treino, a "última carga" não conta ele mesmo
  await page.getByLabel('Abrir treino de Academia').click()
  await expect(page.locator('.cargas li').first()).toContainText('última: 40 kg')
  await expect(page.getByLabel('Carga de hoje em Supino')).toHaveValue('42,5')
  await page.getByRole('button', { name: 'Salvar' }).click()

  // Dieta: marcar os 3 itens de hoje completa o dia
  const hoje = page.locator('button.gc.hoje')
  for (let i = 0; i < 3; i++) await hoje.nth(i).click()
  await expect(page.locator('.placar-dieta')).toContainText('1/5 dia completo')
  expect(await documento(page, 'dieta/2026-12-18')).toEqual({ itens: { dieta: true, agua: true, doce: true } })

  // Peso: recusa absurdo, um registro por dia, alvo opcional
  await page.getByLabel('Peso de hoje em kg').fill('500')
  await page.getByRole('button', { name: 'Anotar hoje' }).click()
  await expect(page.locator('.s-bloco .aviso')).toHaveText('Confere o valor (em kg).')
  await page.getByLabel('Peso de hoje em kg').fill('82,4')
  await page.getByRole('button', { name: 'Anotar hoje' }).click()
  await page.getByLabel('Peso de hoje em kg').fill('82,1')
  await page.getByRole('button', { name: 'Anotar hoje' }).click()
  await expect.poll(async () => (await colecao(page, 'pesos')).map((p: any) => [p.data, p.kg])).toEqual([['2026-12-18', 82.1]])
  await page.locator('.recolhe-mini summary').click()
  await page.getByLabel('Peso alvo em kg').fill('78')
  await page.getByRole('button', { name: 'Salvar alvo' }).click()
  await expect(page.locator('.peso-resumo')).toContainText('faltam 4,1 kg pro alvo')

  // Tipos de treino editáveis
  await page.getByRole('button', { name: 'Editar tipos' }).click()
  await page.getByLabel('Vezes por semana de Futevôlei').fill('2')
  await page.getByLabel('Novo tipo de treino').fill('Corrida')
  await page.locator('.tipos-edit').getByRole('button', { name: 'Criar' }).click()
  await page.getByRole('button', { name: 'Pronto' }).first().click()
  await expect(page.locator('.botoes-treino .btn')).toHaveText(['+ Academia', '+ Futevôlei', '+ Corrida'])

  // Resumo de saúde aparece na semana
  await abrirAba(page, 'Semana')
  await expect(page.locator('.resumo-saude')).toContainText('Treinos 2/6')
})

test('meta do ano que conta treinos sozinha', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  await abrirAba(page, 'Ano')
  await page.getByRole('button', { name: '+ Nova meta do ano' }).click()
  const form = page.locator('.ano.editando')
  await form.getByLabel('Meta', { exact: true }).fill('Treinar 250 vezes')
  await form.getByLabel('Quantidade').check()
  await form.getByLabel('Contar treinos sozinho (aba Saúde)').check()
  await expect(form.getByLabel('Unidade')).toHaveValue('treinos')
  await expect(form.getByLabel('Já tenho')).toHaveCount(0)
  await form.getByLabel('Alvo').fill('250')
  await form.getByRole('button', { name: 'Salvar' }).click()
  const card = page.locator('article.ano', { hasText: 'Treinar 250 vezes' })
  await expect(card).toContainText('Conta sozinho: academia + futevôlei')
  // Sem prazo: conta os treinos de 2026 inteiro
  const n = (await colecao(page, 'treinos')).filter((t: any) => t.data.startsWith('2026')).length
  await expect(card.locator('.v')).toContainText(`${n} de 250 treinos`)
})
