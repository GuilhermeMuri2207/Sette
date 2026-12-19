import { abrirAba, documento, expect, test } from './base'

test('tema manual vale pro aparelho', async ({ page }) => {
  await page.goto('/')
  await abrirAba(page, 'Config')
  await page.getByRole('radio', { name: 'Escuro' }).click()
  expect(await page.evaluate(() => document.documentElement.style.colorScheme)).toBe('dark')
  expect(await page.evaluate(() => localStorage.getItem('sette-tema'))).toBe('escuro')
  await page.getByRole('radio', { name: 'Automático' }).click()
  expect(await page.evaluate(() => document.documentElement.style.colorScheme)).toBe('')
  expect(await page.evaluate(() => localStorage.getItem('sette-tema'))).toBeNull()
})

test('gasto livre pode ser desligado', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.gasto')).toBeVisible()
  await abrirAba(page, 'Config')
  await page.getByLabel('Mostrar o controle na semana').uncheck()
  await expect.poll(async () => (await documento(page, 'config/geral'))?.gastoAtivo).toBe(false)
  await abrirAba(page, 'Semana')
  await expect(page.locator('.gasto')).toHaveCount(0)
})
