import { defineConfig } from 'vitest/config'

// Testes de unidade: só a lógica (sem tela nem Firebase de verdade)
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['tests/setup-unidade.ts'],
    env: { TZ: 'America/Sao_Paulo' },
  },
})
