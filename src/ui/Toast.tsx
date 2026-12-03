import { useEffect, useState } from 'react'
import { useUi } from '../store/ui'

export function Toast() {
  const toast = useUi((s) => s.toast)
  const [hiddenId, setHiddenId] = useState(0)
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setHiddenId(toast.id), 2200)
    return () => clearTimeout(t)
  }, [toast])

  const shown = toast !== null && toast.id !== hiddenId
  return (
    <div
      role="status"
      className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 pointer-events-none transition-all duration-200 ${shown ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'}`}
    >
      {toast && <div className="px-3.5 py-1.5 rounded-xl bg-slate-900/90 text-white text-xs font-medium shadow-lg">{toast.text}</div>}
    </div>
  )
}
