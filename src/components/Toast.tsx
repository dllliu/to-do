import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

interface ToastInput {
  message: string
  undo?: () => void
}

interface ToastValue {
  show: (toast: ToastInput) => void
  /** Runs the undo of the visible toast, if any. Returns whether something was undone. */
  undo: () => boolean
}

const ToastContext = createContext<ToastValue>({ show: () => {}, undo: () => false })

export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(ToastInput & { id: number }) | null>(null)
  const timer = useRef<number>(undefined)

  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current)
    setToast(null)
  }, [])

  const show = useCallback((input: ToastInput) => {
    window.clearTimeout(timer.current)
    setToast({ ...input, id: Date.now() })
    timer.current = window.setTimeout(() => setToast(null), input.undo ? 6000 : 3000)
  }, [])

  const toastRef = useRef(toast)
  useEffect(() => {
    toastRef.current = toast
  }, [toast])

  const undo = useCallback(() => {
    const current = toastRef.current
    if (!current?.undo) return false
    current.undo()
    dismiss()
    return true
  }, [dismiss])

  return (
    <ToastContext.Provider value={{ show, undo }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] md:pb-6"
      >
        {toast && (
          <div
            key={toast.id}
            className="animate-rise-in pointer-events-auto flex items-center gap-4 rounded-full bg-stone-900 py-2 pr-2 pl-5 text-sm text-stone-50 shadow-lg dark:bg-stone-100 dark:text-stone-900"
          >
            <span>{toast.message}</span>
            {toast.undo ? (
              <button
                type="button"
                onClick={undo}
                className="rounded-full px-3 py-1 font-medium text-sky-300 hover:bg-white/10 dark:text-sky-700 dark:hover:bg-black/5"
              >
                Undo
              </button>
            ) : (
              <span className="w-2" />
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}
