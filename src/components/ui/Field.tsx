import {
  forwardRef,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'
import { cn } from '../../lib/format'

export function Field({
  label,
  hint,
  error,
  htmlFor,
  optional,
  children,
  className,
  action,
}: {
  label?: ReactNode
  hint?: ReactNode
  error?: ReactNode
  htmlFor?: string
  optional?: boolean
  children: ReactNode
  className?: string
  action?: ReactNode
}) {
  return (
    <div className={cn('wom-field', className)}>
      {label && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <label className="wom-label" htmlFor={htmlFor}>
            {label}
            {optional && <span className="wom-label__optional">اختیاری</span>}
          </label>
          {action}
        </div>
      )}
      {children}
      {error ? (
        <span className="wom-error-text" role="alert">
          <AlertCircle aria-hidden="true" />
          {error}
        </span>
      ) : (
        hint && <span className="wom-hint">{hint}</span>
      )}
    </div>
  )
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  suffix?: ReactNode
}

export function Input({ suffix, className, ...rest }: InputProps) {
  if (suffix) {
    return (
      <div className="wom-input-wrap">
        <input className={cn('wom-input', className)} {...rest} />
        <span className="wom-input-suffix-text" aria-hidden="true">
          {suffix}
        </span>
      </div>
    )
  }
  return <input className={cn('wom-input', className)} {...rest} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn('wom-select', className)} {...rest}>
      {children}
    </select>
  )
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...rest }, ref) {
    return <textarea ref={ref} className={cn('wom-textarea', className)} {...rest} />
  },
)

export function SecretInput({
  value,
  onChange,
  placeholder,
  id,
  autoFocus,
  invalid,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  id?: string
  autoFocus?: boolean
  invalid?: boolean
}) {
  const [visible, setVisible] = useState(false)
  const generatedId = useId()
  return (
    <div className="wom-input-wrap">
      <input
        id={id ?? generatedId}
        className="wom-input"
        style={{ paddingLeft: 38 }}
        type={visible ? 'text' : 'password'}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
        dir="ltr"
      />
      <span className="wom-input-wrap__affix">
        <button
          type="button"
          className="wom-input-affix-btn"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'مخفی کردن مقدار' : 'نمایش مقدار'}
          aria-pressed={visible}
        >
          {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>
      </span>
    </div>
  )
}
