import { test as base, expect, type Page } from '@playwright/test'

/** Todo teste começa com o relógio em sex 18/dez/2026 10h (o horário continua andando a partir daí). */
export const HOJE = new Date('2026-12-18T10:00:00-03:00')

export const test = base.extend({
  page: async ({ page }, usar, info) => {
    await page.clock.setFixedTime(HOJE)
    const erros: string[] = []
    page.on('pageerror', (e) => erros.push(e.message))
    await usar(page)
    if (info.status !== info.expectedStatus) {
      // Aparece no log do GitHub Actions: o que estava na tela quando o teste falhou
      const tela = await page.evaluate(() => ({
        avisos: [...document.querySelectorAll('.aviso')].map((e) => e.textContent),
        toast: document.querySelector('.toast')?.textContent ?? null,
        foco: document.activeElement?.outerHTML.slice(0, 160),
        texto: document.body.innerText.replace(/\s+/g, ' ').slice(-1500),
      })).catch(() => null)
      console.log(`\n--- Tela no momento da falha (${info.title}) ---\n${JSON.stringify(tela, null, 2)}\n`)
    }
    expect(erros, 'erros de JavaScript na página').toEqual([])
  },
})
export { expect }

/** Documentos de uma coleção do usuário de teste, direto do Firestore falso. */
export const colecao = (page: Page, nome: string) =>
  page.evaluate((n) => [...(window as any).__store.entries()]
    .filter(([k]: [string]) => k.startsWith(`usuarios/u1/${n}/`) && k.split('/').length === 4)
    .map(([k, v]: [string, any]) => ({ id: k.split('/').pop(), ...v })), nome)

/** Um documento do usuário de teste (ex.: "config/areas"). */
export const documento = (page: Page, caminho: string) =>
  page.evaluate((c) => (window as any).__store.get(`usuarios/u1/${c}`) ?? null, caminho)

export const abrirAba = (page: Page, nome: 'Semana' | 'Saúde' | 'Ano' | 'Config') =>
  page.getByRole('navigation', { name: 'Telas' }).getByRole('link', { name: nome, exact: true }).click()
