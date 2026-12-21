import { abrirAba, documento, expect, test } from './base'

test('criar, renomear, reordenar, trocar cor, arquivar e apagar áreas', async ({ page }) => {
  await page.goto('/')
  await abrirAba(page, 'Config')
  const lista = async () => (await documento(page, 'config/areas')).lista as any[]

  const nome = page.getByLabel('Nome da área Saroma')
  await nome.fill('Confeitaria')
  await nome.press('Enter')
  await expect.poll(async () => (await lista()).find((a) => a.id === 'Saroma')?.nome).toBe('Confeitaria')

  await page.getByLabel('Descer Finanças').click()
  await expect.poll(async () => (await lista()).map((a) => a.id).slice(0, 2)).toEqual(['Trabalho', 'Finanças'])

  await page.getByLabel('Trocar cor de Trabalho').click()
  await page.getByLabel('#0ea5a4').click()
  await expect.poll(async () => (await lista()).find((a) => a.id === 'Trabalho')?.cor).toBe('#0ea5a4')

  await page.getByLabel('Nome da nova área').fill('Academia')
  await page.getByRole('button', { name: 'Criar' }).click()
  await page.getByLabel('Nome da nova área').fill('academia')
  await page.getByRole('button', { name: 'Criar' }).click()
  await expect(page.locator('.areas-cfg .aviso')).toHaveText('Já existe uma área com esse nome.')

  await page.getByLabel('Arquivar Vida pessoal').click()
  await page.getByLabel('Arquivar Academia').click()
  await page.locator('.arquivadas summary').click()
  // Só dá pra apagar área sem nada ligado
  await expect(page.locator('.arquivadas li', { hasText: 'Vida pessoal' }).getByRole('button', { name: 'Apagar' })).toHaveCount(0)
  await page.locator('.arquivadas li', { hasText: 'Academia' }).getByRole('button', { name: 'Apagar' }).click()
  await expect.poll(async () => (await lista()).map((a) => [a.nome, !!a.arquivada]))
    .toEqual([['Trabalho', false], ['Finanças', false], ['Projetos pessoais', false], ['Confeitaria', false], ['Vida pessoal', true]])

  // Na semana: área arquivada some do select, mas as metas dela continuam aparecendo
  await abrirAba(page, 'Semana')
  await page.getByLabel('Nova meta').fill('x')
  await expect(page.locator('.nova select').first().locator('option')).toHaveText(['Trabalho', 'Finanças', 'Projetos pessoais', 'Confeitaria'])
  await expect(page.locator('section.area h2', { hasText: 'Vida pessoal' })).toBeVisible()
})
