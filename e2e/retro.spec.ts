import { abrirAba, documento, expect, test } from './base'

test('retrospectiva do ano: cards, navegação e imagem pra compartilhar', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  await expect(page.locator('.aviso-retro')).toHaveCount(0) // 18/dez: sem aviso
  await abrirAba(page, 'Ano')
  await expect(page.locator('.retro-banner')).toContainText('Prévia até hoje')
  await expect(page.locator('.retro-chips .chip').first()).toHaveText('dez · até agora')

  await page.locator('.retro-banner').click()
  await expect(page.locator('.progresso span')).toHaveCount(6)
  const conteudo = page.locator('.retro-conteudo')
  await expect(conteudo).toContainText('Teu ano')
  await page.keyboard.press('ArrowRight')
  await expect(conteudo).toContainText('semanas boas de')
  await page.keyboard.press('ArrowRight')
  await expect(conteudo).toContainText('Tua área mais forte')
  await page.keyboard.press('ArrowRight')
  await expect(conteudo).toContainText('Tu treinou')
  await page.keyboard.press('ArrowRight')
  await expect(conteudo).toContainText('Ler 40 páginas')
  // Toque na esquerda volta
  const box = (await page.locator('.retro-card').boundingBox())!
  await page.mouse.click(box.x + 20, box.y + box.height / 2)
  await expect(conteudo).toContainText('Tu treinou')
  // Passa sozinho
  await expect(conteudo).toContainText('Ler 40 páginas', { timeout: 9000 })

  await page.keyboard.press('ArrowRight')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  expect((await download).suggestedFilename()).toBe('sette-retrospectiva-2026.png')

  await page.getByRole('button', { name: 'Fechar retrospectiva' }).click()
  await expect(page.locator('.retro')).toHaveCount(0)
  expect(await documento(page, 'config/geral')).toMatchObject({ retrosVistos: ['2026'] })
})

test('retrospectiva do mês é mais curta', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  await abrirAba(page, 'Ano')
  await page.locator('.retro-chips .chip', { hasText: 'nov' }).click()
  await expect(page.locator('.progresso span')).toHaveCount(5)
  await expect(page.locator('.retro-conteudo')).toContainText('Teu novembro')
})

for (const [data, texto] of [['2026-12-31T10:00:00-03:00', 'de 2026'], ['2026-12-03T10:00:00-03:00', 'de novembro']]) {
  test(`aviso da retrospectiva em ${data.slice(0, 10)}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(data))
    await page.goto('/?demo&nome=Lia')
    await expect(page.locator('.aviso-retro b')).toHaveText(`Tua retrospectiva ${texto} tá pronta`)
    await page.getByRole('button', { name: 'Dispensar aviso da retrospectiva' }).click()
    await expect(page.locator('.aviso-retro')).toHaveCount(0)
  })
}
