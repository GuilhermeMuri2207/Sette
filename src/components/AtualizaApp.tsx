import { useRegisterSW } from 'virtual:pwa-register/react'

/** Registra o service worker e avisa quando tem versão nova publicada. */
export function AtualizaApp() {
  const {
    needRefresh: [temNova, setTemNova],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return
      // No celular, abrir o app pela tela inicial muitas vezes só traz de volta a página que estava
      // em segundo plano, sem recarregar. Então procura versão nova sempre que o app volta pra frente
      // (no máximo 1x por minuto) e, com ele aberto direto, de hora em hora.
      let ultima = Date.now()
      const procurar = () => {
        if (Date.now() - ultima < 60_000) return
        ultima = Date.now()
        reg.update().catch(() => {}) // sem internet: tenta na próxima
      }
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && procurar())
      addEventListener('focus', procurar)
      setInterval(procurar, 60 * 60 * 1000)
    },
  })

  if (!temNova) return null
  return (
    <div className="aviso-versao" role="status">
      <span>Versão nova disponível</span>
      <button className="depois" onClick={() => setTemNova(false)}>Depois</button>
      <button onClick={() => updateServiceWorker(true)}>Atualizar</button>
    </div>
  )
}
