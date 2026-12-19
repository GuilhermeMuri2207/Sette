import { colecao, documento, expect, test } from './base'

const metaPorTexto = async (page: any, texto: string) => (await colecao(page, 'metas')).find((m: any) => m.texto === texto)
const noGrupo = (page: any, texto: string) => page.locator('section.area:not(.pra-hoje) li', { hasText: texto })

test('régua e "Pra hoje" mostram metas com dia e atrasadas', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  await expect(page.locator('.regua li').first()).toHaveAttribute('aria-label', 'seg 14: 0 de 1 metas do dia')
  await expect(page.locator('.regua .pontos.atr')).toHaveCount(2)
  await expect(page.locator('.pra-hoje li .tx > div')).toHaveText(['Revisar o PR do time', 'Guardar R$ 200 na reserva', 'Marcar o dentista'])
  await expect(page.locator('.pra-hoje .chip-dia option:checked')).toHaveText(['atrasada · seg 14', 'atrasada · qua 16', 'hoje'])
})

test('criar, editar e tirar o dia de uma meta', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  await page.locator('.nova input').first().fill('Levar o carro na revisão')
  await page.getByLabel('Dia da meta').first().selectOption({ label: 'sáb 19' })
  await page.locator('.nova').getByRole('button', { name: 'Adicionar' }).click()
  await expect.poll(async () => (await metaPorTexto(page, 'Levar o carro na revisão'))?.dia).toBe('2026-12-19')

  // O lápis abre a edição só no grupo tocado (a meta pode estar no "Pra hoje" também)
  await noGrupo(page, 'Ler 40 páginas').getByRole('button', { name: 'Editar' }).click()
  await expect(page.locator('input.ed')).toHaveCount(1)
  await page.locator('.ed-grupo select').selectOption({ label: 'qui 17' })
  await page.getByRole('button', { name: 'OK' }).click()
  await expect.poll(async () => (await metaPorTexto(page, 'Ler 40 páginas'))?.dia).toBe('2026-12-17')

  await noGrupo(page, 'Pagar o cartão').locator('.chip-dia').selectOption({ label: 'sem dia' })
  await expect.poll(async () => (await metaPorTexto(page, 'Pagar o cartão'))?.dia).toBeNull()
})

test('recorrente com dia nasce no mesmo dia da semana seguinte', async ({ page }) => {
  await page.goto('/?demo&nome=Lia')
  await page.locator('.nova input').first().fill('Levar o carro na revisão')
  await page.getByLabel('Dia da meta').first().selectOption({ label: 'sáb 19' })
  await page.locator('.nova').getByRole('button', { name: 'Adicionar' }).click()
  await noGrupo(page, 'Levar o carro').getByRole('button', { name: 'Repetir toda semana' }).click()
  await expect(page.locator('.toast').first()).toContainText('Vai repetir todo sábado')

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
