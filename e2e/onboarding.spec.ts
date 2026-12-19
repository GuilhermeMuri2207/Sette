import { abrirAba, colecao, documento, expect, test } from './base'

test('usuário novo passa pelo onboarding e cai na semana', async ({ page }) => {
  await page.goto('/?novo&nome=Lia%20Moraes')
  await expect(page.getByRole('heading', { name: 'Oi, Lia.' })).toBeVisible()
  await page.getByRole('button', { name: 'Começar' }).click()

  // Áreas: precisa de pelo menos uma; "Outra área" não duplica
  await expect(page.locator('.onb-acoes .verde')).toBeDisabled()
  await page.getByRole('button', { name: 'Trabalho' }).click()
  await page.getByRole('button', { name: 'Estudos' }).click()
  await page.getByLabel('Outra área').fill('Academia')
  await page.getByRole('button', { name: 'Adicionar' }).click()
  await page.getByLabel('Outra área').fill('trabalho')
  await page.getByRole('button', { name: 'Adicionar' }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect.poll(async () => (await documento(page, 'config/areas'))?.lista.map((a: any) => a.nome)).toEqual(['Trabalho', 'Estudos', 'Academia'])
  expect(await documento(page, 'config/geral')).toMatchObject({ gastoAtivo: false })

  // Primeiras metas
  await page.getByLabel('Trabalho', { exact: true }).fill('Entregar relatório')
  await page.getByLabel('Academia', { exact: true }).fill('Treinar 3x')
  await page.locator('.onb-meta', { hasText: 'Academia' }).getByLabel('Toda semana').check()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect.poll(async () => (await colecao(page, 'metas')).map((m: any) => m.texto).sort()).toEqual(['Entregar relatório', 'Treinar 3x'])
  expect((await colecao(page, 'recorrentes')).map((r: any) => r.texto)).toEqual(['Treinar 3x'])

  // Gasto livre: valida e liga
  await page.getByRole('button', { name: 'Salvar e começar' }).click()
  await expect(page.locator('.onb .aviso')).toContainText('maior que zero')
  await page.getByLabel('Gasto livre por semana em reais').fill('150')
  await page.getByRole('button', { name: 'Salvar e começar' }).click()

  await expect(page.locator('section.area h2')).toHaveText([/Trabalho/, /Academia/])
  expect(await documento(page, 'config/geral')).toMatchObject({ gastoAtivo: true, limiteSemana: 150 })
  await expect(page.locator('.gasto')).toBeVisible()
})

test('quem já tem dados não vê onboarding e as áreas antigas são migradas', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('section.area').first()).toBeVisible()
  await expect(page.locator('.onb')).toHaveCount(0)
  await expect.poll(async () => (await documento(page, 'config/areas'))?.lista.map((a: any) => a.id))
    .toEqual(['Finanças', 'Trabalho', 'Projetos pessoais', 'Saroma', 'Vida pessoal'])
  await abrirAba(page, 'Config')
  await expect(page.getByLabel('Nome da área Saroma')).toBeVisible()
})
