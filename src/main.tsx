import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { AtualizaApp } from './components/AtualizaApp'
import './estilos.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <AtualizaApp />
  </StrictMode>,
)
