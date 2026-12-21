import { colecao, documento, expect, test } from './base'

const metaPorTexto = async (page: any, texto: string) => (await colecao(page, 'metas')).find((m: any) => m.texto === texto)
const noGrupo = (page: any, texto: string) => page.locator('section.area:not(.pra-hoje) li', { hasText: texto })

test('régua e "Pra hoje" mostram metas com dia e atrasadas', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  await expect(page.locator('.regua li').first()).toHaveAttribute('aria-label', 'seg 14: 0 de 1 metas do dia')
  await expect(page.locator('.regua .pontos.atr')).toHaveCount(2)
  await expect(page.locator('.pra-hoje li .tx > div')).toHaveText(['Revisar o PR do time', 'Guardar R$ 200 na reserva', 'Marcar o dentista'])
  await expect(page.locator('.pra-hoje .chip-dia')).toHaveText(['atrasada · seg 14', 'atrasada · qua 16', 'hoje'])
  // Quem está no "Pra hoje" não aparece repetido no grupo da área
  await expect(page.locator('section.area li', { hasText: 'Revisar o PR do time' })).toHaveCount(1)
})

test('criar, editar e tirar o dia de uma meta', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  // As opções da nova meta só aparecem depois de começar a digitar
  await expect(page.locator('.nova').getByLabel('Dia da meta')).toHaveCount(0)
  await page.getByLabel('Nova meta').fill('Levar o carro na revisão')
  await page.locator('.nova').getByLabel('Dia da meta').selectOption({ label: 'sáb 19' })
  await page.locator('.nova').getByRole('button', { name: 'Adicionar' }).click()
  await expect.poll(async () => (await metaPorTexto(page, 'Levar o carro na revisão'))?.dia).toBe('2026-12-19')

  // Tocar na meta abre a folha: muda texto, dia, área e observação
  await noGrupo(page, 'Ler 40 páginas').locator('.tx').click()
  const folha = page.getByRole('dialog', { name: 'Editar meta' })
  await folha.getByLabel('Texto da meta').fill('Ler 50 páginas')
  await folha.getByLabel('Dia da meta').selectOption({ label: 'qui 17' })
  await folha.getByLabel('Observação').fill('livro do clube')
  await folha.getByRole('button', { name: 'Salvar' }).click()
  await expect(folha).toHaveCount(0)
  await expect.poll(async () => await metaPorTexto(page, 'Ler 50 páginas')).toMatchObject({ dia: '2026-12-17', obs: 'livro do clube' })

  await noGrupo(page, 'Pagar o cartão').locator('.tx').click()
  await folha.getByLabel('Dia da meta').selectOption({ label: 'Semana toda' })
  await folha.getByRole('button', { name: 'Salvar' }).click()
  await expect.poll(async () => (await metaPorTexto(page, 'Pagar o cartão'))?.dia).toBeNull()

  // Cancelar (ou tocar fora) não muda nada
  await noGrupo(page, 'Pagar o cartão').locator('.tx').click()
  await folha.getByLabel('Texto da meta').fill('outra coisa')
  await page.keyboard.press('Escape')
  await expect(folha).toHaveCount(0)
  expect(await metaPorTexto(page, 'outra coisa')).toBeUndefined()
})

test('apagar pela folha e desfazer', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  await noGrupo(page, 'Pagar o cartão').locator('.tx').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click()
  await expect.poll(async () => await metaPorTexto(page, 'Pagar o cartão')).toBeUndefined()
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect.poll(async () => (await metaPorTexto(page, 'Pagar o cartão'))?.feito).toBe(true)
})

test('feitas ficam no fim do grupo', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  const grupo = page.locator('section.area', { has: page.getByRole('heading', { name: /^Finanças/ }) })
  const itens = grupo.locator('li')
  const n = await itens.count()
  const feitas = await grupo.locator('li.ok').count()
  for (let i = 0; i < n; i++) {
    const ok = await itens.nth(i).evaluate((e) => e.classList.contains('ok'))
    expect(ok).toBe(i >= n - feitas)
  }
})

test('recorrente com dia nasce no mesmo dia da semana seguinte', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  await page.getByLabel('Nova meta').fill('Levar o carro na revisão')
  await page.locator('.nova').getByLabel('Dia da meta').selectOption({ label: 'sáb 19' })
  await page.locator('.nova').getByRole('button', { name: 'Adicionar' }).click()
  await noGrupo(page, 'Levar o carro').locator('.tx').click()
  await page.getByRole('dialog').getByLabel(/Repetir toda semana/).check()
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click()
  await expect(page.locator('.toast').first()).toContainText('Vai repetir todo sábado')
  await expect(noGrupo(page, 'Levar o carro').locator('.rep')).toBeVisible()

  await page.getByRole('button', { name: 'Próxima semana' }).click()
  await page.getByRole('button', { name: 'Começar semana' }).click()
  await expect.poll(async () => (await colecao(page, 'metas')).filter((m: any) => m.semana === '2026-12-21').length).toBeGreaterThan(0)
  const proxima = (await colecao(page, 'metas')).filter((m: any) => m.semana === '2026-12-21')
  const dia = (t: string) => proxima.find((m: any) => m.texto === t)?.dia
  expect(dia('Levar o carro na revisão')).toBe('2026-12-26') // pendente + recorrente de sábado
  expect(dia('Guardar R$ 200 na reserva')).toBe('2026-12-27') // recorrente de domingo
  expect(dia('Correr 3x')).toBeNull() // recorrente sem dia
})

test('resumo da semana passada aparece e some ao fechar', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  const resumo = page.locator('.resumo')
  await expect(resumo).toContainText('7/8')
  await expect(resumo).toContainText('3 semanas boas seguidas')
  await resumo.getByRole('button', { name: 'Fechar resumo' }).click()
  await expect(resumo).toHaveCount(0)
  expect(await documento(page, 'config/geral')).toMatchObject({ resumoVisto: '2026-12-07' })
})

test('gasto livre: card só mostra, a folha lança e lista', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  const card = page.locator('button.gasto')
  await expect(card.locator('input')).toHaveCount(0)
  const antes = (await colecao(page, 'gastos')).length
  await card.click()
  const folha = page.getByRole('dialog', { name: 'Gastos da semana' })
  await expect(folha.getByRole('button', { name: 'Lançar' })).toBeDisabled()
  await folha.getByLabel('Valor do gasto').fill('12,50')
  await folha.getByLabel('Descrição do gasto').fill('açaí')
  await folha.getByRole('button', { name: 'Lançar' }).click()
  await expect(folha).toHaveCount(0)
  await expect(page.locator('.toast').first()).toContainText('R$ 12,50 lançado')
  await expect.poll(async () => (await colecao(page, 'gastos')).length).toBe(antes + 1)
  expect((await colecao(page, 'gastos')).find((g: any) => g.desc === 'açaí')).toMatchObject({ valor: 12.5, semana: '2026-12-14' })
})

test('link #gasto abre direto a folha de lançar', async ({ page }) => {
  await page.goto('/?demo&nome=Lia#gasto')
  await expect(page.getByRole('dialog', { name: 'Gastos da semana' })).toBeVisible()
  await expect(page.getByLabel('Valor do gasto')).toBeFocused()
  await page.getByRole('button', { name: 'Fechar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(new URL(page.url()).hash).toBe('#semana')
})
