import { useState } from 'react'

/** Tema por aparelho: o celular pode ficar escuro e o PC claro, por exemplo. */
export type Tema = 'auto' | 'claro' | 'escuro'
const CHAVE = 'sette-tema'
const COR = { claro: '#eef1f6', escuro: '#10162b' }

export function lerTema(): Tema {
  try {
    const t = localStorage.getItem(CHAVE)
    return t === 'claro' || t === 'escuro' ? t : 'auto'
  } catch {
    return 'auto'
  }
}

/** As cores do CSS usam light-dark(), então basta forçar o color-scheme da página. */
export function aplicarTema(t: Tema) {
  const raiz = document.documentElement
  raiz.style.colorScheme = t === 'claro' ? 'light' : t === 'escuro' ? 'dark' : ''
  // Barra do navegador/status bar acompanha
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    const media = m.getAttribute('media') ?? ''
    m.content = t === 'auto' ? (media.includes('dark') ? COR.escuro : COR.claro) : COR[t]
  })
}

export function useTema() {
  const [tema, setTema] = useState<Tema>(lerTema)
  const escolher = (t: Tema) => {
    setTema(t)
    aplicarTema(t)
    try {
      if (t === 'auto') localStorage.removeItem(CHAVE)
      else localStorage.setItem(CHAVE, t)
    } catch {
      /* navegador sem armazenamento: vale só nesta aba */
    }
  }
  return { tema, escolher }
}
