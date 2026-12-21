import { abrirAba, colecao, expect, test } from './base'

test('metas do ano: criar, corrigir valor, reordenar, bater, arquivar e apagar', async ({ page }) => {
  await page.goto('/')
  await abrirAba(page, 'Ano')
  const form = page.locator('.ano.editando')

  await page.getByRole('button', { name: '+ Nova meta do ano' }).click()
  await form.getByLabel('Meta', { exact: true }).fill('Reserva de emergência')
  await form.getByLabel('Alvo').fill('1.500,50')
  await form.getByLabel('Já tenho').fill('1500.5')
  await form.getByLabel('Prazo').fill('2027-06')
  await form.getByRole('button', { name: 'Salvar' }).click()
  await expect.poll(async () => (await colecao(page, 'anuais')).find((a: any) => a.titulo === 'Reserva de emergência'))
    .toMatchObject({ alvo: 1500.5, atual: 1500.5, prazo: '2027-06-01', ordem: 2 })
  // Batida: vai pro fim, com selo, e centavos aparecem
  await expect(page.locator('article.ano.batida')).toContainText('R$ 1.500,50')

  await page.getByLabel('Editar Entrada do carro').click()
  await form.getByLabel('Já tenho').fill('6000')
  await form.getByRole('button', { name: 'Salvar' }).click()
  await expect.poll(async () => (await colecao(page, 'anuais')).find((a: any) => a.titulo === 'Entrada do carro')?.atual).toBe(6000)

  await page.getByRole('button', { name: '+ Nova meta do ano' }).click()
  await form.getByLabel('Meta', { exact: true }).fill('Viagem')
  await form.getByLabel('Alvo').fill('3000')
  await form.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.locator('article.ano h3')).toHaveText(['Entrada do carro', 'Viagem', 'Reserva de emergência'])
  // As setas só aparecem no modo Organizar (e o lápis some)
  await expect(page.getByLabel('Subir Viagem')).toHaveCount(0)
  await page.getByRole('button', { name: 'Organizar' }).click()
  await expect(page.getByLabel('Editar Viagem')).toHaveCount(0)
  await page.getByLabel('Subir Viagem').click()
  await expect(page.locator('article.ano h3')).toHaveText(['Viagem', 'Entrada do carro', 'Reserva de emergência'])
  await page.getByRole('button', { name: 'Pronto' }).click()

  await page.getByRole('button', { name: 'Arquivar' }).click()
  await page.locator('.concluidas summary').click()
  await expect(page.locator('.concluidas li')).toContainText(['Reserva de emergência'])

  await page.getByLabel('Editar Viagem').click()
  await form.getByRole('button', { name: 'Apagar' }).click()
  await expect(page.locator('article.ano h3')).toHaveText(['Entrada do carro'])
})

test('detalhes ficam recolhidos e a nota vira lista', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  await abrirAba(page, 'Ano')
  const card = page.locator('article.ano', { hasText: 'Braboard' })
  await expect(card.locator('.detalhes-corpo')).toHaveCount(0)
  await card.getByRole('button', { name: 'Ver detalhes' }).click()
  await expect(card.locator('dl dt')).toHaveText(['Faltam', 'Prazo', 'Por mês'])
  await expect(card.locator('dl dd')).toHaveText(['4 marcos', 'jul/27 (8 meses)', '~1 marco'])
  await expect(card.locator('ol.nota-ano li')).toHaveText(['Grupos e jogadores', 'Placar da partida', 'Ranking e sorteador de duplas', 'No ar com URL'])

  const reserva = page.locator('article.ano', { hasText: 'Reserva de emergência' })
  await reserva.getByRole('button', { name: 'Ver detalhes' }).click()
  await expect(reserva.locator('dl dt')).toHaveText(['Faltam', 'Prazo', 'Por mês', 'Por semana'])
  await expect(page.locator('article.ano.batida .detalhes')).toHaveCount(0)
})

test('somar abre o campo só quando pede e fecha depois', async ({ page }) => {
  await page.goto('/')
  await abrirAba(page, 'Ano')
  const card = page.locator('article.ano', { hasText: 'Entrada do carro' })
  await expect(card.getByLabel('Somar em Entrada do carro')).toHaveCount(0)
  await card.getByRole('button', { name: '+ Guardar valor' }).click()
  await card.getByLabel('Somar em Entrada do carro').fill('250')
  await card.getByRole('button', { name: 'Guardar' }).click()
  await expect.poll(async () => (await colecao(page, 'anuais')).find((a: any) => a.titulo === 'Entrada do carro')?.atual).toBe(5250)
  await expect(card.getByLabel('Somar em Entrada do carro')).toHaveCount(0)
})
