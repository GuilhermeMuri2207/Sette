import { useRegisterSW } from 'virtual:pwa-register/react'

/** Registra o service worker e avisa quando tem versão nova publicada. */
export function AtualizaApp() {
  const {
    needRefresh: [temNova, setTemNova],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Com o app aberto muito tempo (PWA na tela inicial), procura versão nova de hora em hora
      if (reg) setInterval(() => reg.update(), 60 * 60 * 1000)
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
