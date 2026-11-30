import { useLayoutEffect, useRef, type TextareaHTMLAttributes } from 'react'

/** Textarea that wraps long text and grows to fit it, never shorter than `rows`. */
export function AutoTextarea({
  value,
  className,
  rows = 1,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    const style = getComputedStyle(el)
    const line = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.4 || 20
    const pad = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0)
    const min = line * Number(rows) + pad
    el.style.height = `${Math.max(el.scrollHeight, min)}px`
  }, [value, rows])

  return (
    <textarea
      ref={ref}
      rows={rows}
      value={value}
      className={`resize-none overflow-hidden ${className ?? ''}`}
      {...props}
    />
  )
}
