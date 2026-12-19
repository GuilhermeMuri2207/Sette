import { defineConfig } from '@playwright/test'

// Testes de ponta a ponta: o app roda com o Firebase falso (e2e/app), num celular de 390px,
// com o relógio parado em sex 18/dez/2026 10h (ver e2e/base.ts).
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: 'http://localhost:5199',
    viewport: { width: 390, height: 844 },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    // Num Chrome já instalado (ex.: CHROME_PATH=/usr/bin/google-chrome), sem baixar o do Playwright
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: {
    command: 'npx vite --config e2e/vite.config.ts',
    url: 'http://localhost:5199',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
