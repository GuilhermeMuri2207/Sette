import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

type Desfazer = () => Promise<unknown> | void
const Ctx = createContext<(msg: string, desfazer?: Desfazer) => void>(() => {})

export const useToast = () => useContext(Ctx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null)
  const desfazer = useRef<Desfazer | undefined>()
  const timer = useRef<number>()

  const mostrar = useCallback((m: string, d?: Desfazer) => {
    setMsg(m)
    desfazer.current = d
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(null), 6000)
  }, [])

  return (
    <Ctx.Provider value={mostrar}>
      {children}
      {msg && (
        <div className="toast" role="status">
          <span>{msg}</span>
          {desfazer.current && (
            <button
              onClick={async () => {
                const d = desfazer.current
                setMsg(null)
                desfazer.current = undefined
                await d?.()
              }}
            >
              Desfazer
            </button>
          )}
        </div>
      )}
    </Ctx.Provider>
  )
}
