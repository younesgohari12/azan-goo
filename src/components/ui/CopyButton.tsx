import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { copyText } from '../../lib/clipboard'

export function CopyButton({ value, label = 'کپی' }: { value: string; label?: string }) {
  const [done, setDone] = useState(false)

  const copy = async () => {
    await copyText(value)
    setDone(true)
    window.setTimeout(() => setDone(false), 1800)
  }

  return (
    <button
      type="button"
      className={`wom-copy-btn${done ? ' wom-copy-btn--done' : ''}`}
      onClick={copy}
      aria-label={done ? 'کپی شد' : label}
    >
      {done ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {done ? 'کپی شد' : label}
    </button>
  )
}
