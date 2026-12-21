import { abrirAba, expect, test } from './base'

/** Quantos documentos o usuário de teste ainda tem no Firestore falso. */
const docsDoUsuario = (page: import('@playwright/test').Page) =>
  page.evaluate(() => [...(window as any).__store.keys()].filter((k: string) => k.startsWith('usuarios/u1/')).length)

test('privacidade abre pelo login e pela Config, e o voltar funciona', async ({ page }) => {
  await page.goto('/?sair')
  await page.getByRole('link', { name: 'Privacidade' }).click()
  await expect(page.getByRole('heading', { name: 'Privacidade', level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Seus direitos' })).toBeVisible()
  await page.getByRole('button', { name: '← Voltar' }).click()
  await expect(page.locator('main.login')).toBeVisible()

  await page.goto('/')
  await abrirAba(page, 'Config')
  await page.getByRole('link', { name: 'Privacidade' }).click()
  await expect(page.getByRole('heading', { name: 'Privacidade', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: '← Voltar' }).click()
  await expect(page.getByRole('heading', { name: 'Config', level: 1 })).toBeVisible()
})

test('apagar conta: só libera com APAGAR, cancelar não apaga nada, confirmar apaga tudo', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  await abrirAba(page, 'Config')
  const antes = await docsDoUsuario(page)
  expect(antes).toBeGreaterThan(10)

  await page.locator('.apagar-conta summary').click()
  const botao = page.getByRole('button', { name: 'Apagar tudo e sair' })
  const campo = page.getByLabel('Para confirmar, digite APAGAR')
  await expect(botao).toBeDisabled()
  await campo.fill('apaga')
  await expect(botao).toBeDisabled()
  await campo.fill('apagar')
  await expect(botao).toBeEnabled()

  // Fechou o popup do Google: nada some
  await page.evaluate(() => ((window as any).__reauthFalha = 'auth/popup-closed-by-user'))
  await botao.click()
  await expect(page.getByRole('alert')).toHaveText('Você fechou a janela do Google. Nada foi apagado.')
  expect(await docsDoUsuario(page)).toBe(antes)

  // Confirmou: dados e conta somem e volta pro login
  await page.evaluate(() => ((window as any).__reauthFalha = undefined))
  await botao.click()
  await expect(page.locator('main.login')).toBeVisible()
  expect(await docsDoUsuario(page)).toBe(0)
  expect(await page.evaluate(() => (window as any).__contaApagada)).toBe(true)
})
