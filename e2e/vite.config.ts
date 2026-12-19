import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Servidor do app de teste: mesmo código de src/, Firebase trocado pelo falso
const aqui = path.dirname(fileURLToPath(import.meta.url))
export default defineConfig({
  root: path.join(aqui, 'app'),
  plugins: [react()],
  resolve: {
    alias: [
      { find: 'firebase/firestore', replacement: path.join(aqui, 'app/firebase/firestore.ts') },
      { find: 'firebase/auth', replacement: path.join(aqui, 'app/firebase/auth.ts') },
      { find: 'firebase/app', replacement: path.join(aqui, 'app/firebase/app.ts') },
      { find: /^\/src\//, replacement: path.join(aqui, '../src') + '/' },
    ],
  },
  server: { port: 5199, strictPort: true, fs: { allow: [path.join(aqui, '..')] } },
  logLevel: 'warn',
})
