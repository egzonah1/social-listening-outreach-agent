// Small, consistent building blocks (in the style of shadcn/ui, written by hand
// so there is no generated code to explain).

import clsx from 'clsx'
import { AlertTriangle, Loader2 } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { Tone } from '../lib/labels'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800 shadow-[0_6px_18px_rgba(31,111,224,0.25)]',
  secondary: 'bg-transparent text-ink ring-1 ring-inset ring-[rgba(20,40,80,0.18)] hover:bg-white/70',
  ghost: 'text-ink-muted hover:bg-white/70 hover:text-ink',
  danger: 'bg-transparent text-danger ring-1 ring-inset ring-[rgba(180,35,60,0.3)] hover:bg-red-50',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'sm' | 'md'
  loading?: boolean
  icon?: ReactNode
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      className={clsx(
        'inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm',
        VARIANTS[variant],
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-variant={variant}
      {...props}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
}

const TONES: Record<Tone, string> = {
  slate: 'bg-[#eef0f4] text-[#3d4556] ring-transparent',
  blue: 'bg-[#e1eeff] text-[#1653ad] ring-transparent',
  green: 'bg-[#dcf6ea] text-[#0f6e4c] ring-transparent',
  amber: 'bg-[#fff1d6] text-[#8a5500] ring-transparent',
  red: 'bg-[#fde4ee] text-[#a3305f] ring-transparent',
  violet: 'bg-[#ece6ff] text-[#5b3cc4] ring-transparent',
  brand: 'bg-[#e1eeff] text-[#1653ad] ring-transparent',
}

export function Badge({
  tone = 'slate',
  children,
  title,
}: {
  tone?: Tone
  children: ReactNode
  title?: string
}) {
  return (
    <span
      title={title}
      data-tone={tone}
      className={clsx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        TONES[tone],
      )}
    >
      {children}
    </span>
  )
}

/** A glass card. `tilt` adds the small 3D tilt on hover; leave it off for forms. */
export function Card({
  children,
  className,
  tilt = false,
}: {
  children: ReactNode
  className?: string
  tilt?: boolean
}) {
  return <section className={clsx('glass-card rounded-2xl', tilt && 'tilt', className)}>{children}</section>
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 py-8 text-sm text-ink-muted">
      <Loader2 className="size-4 animate-spin" aria-hidden />
      {label}
    </div>
  )
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Something went wrong.'
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p className="flex-1">{message}</p>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="glass-card rounded-2xl border-dashed px-6 py-12 text-center">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string
  hint?: string
  error?: string
  children: ReactNode
  htmlFor?: string
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-red-700">{error}</p>
      ) : (
        hint && <p className="text-xs text-ink-muted">{hint}</p>
      )}
    </div>
  )
}

const fieldBase =
  'rounded-[10px] border-0 bg-white px-3 py-2 text-sm text-ink ring-1 ring-inset ring-[rgba(20,40,80,0.18)] placeholder:text-slate-500 focus:ring-2 focus:ring-inset focus:ring-brand-700'

export const inputClass = `block w-full ${fieldBase}`
export const selectClass = `w-auto ${fieldBase}`

/** A big number with a label, for dashboards. */
export function StatTile({
  label,
  value,
  icon,
  highlight = false,
}: {
  label: string
  value: number
  icon?: ReactNode
  highlight?: boolean
}) {
  return (
    <Card tilt className="px-4 py-3">
      <p className="flex items-center gap-1.5 text-xs text-ink-muted">
        {icon}
        {label}
      </p>
      <p
        className={clsx(
          'mt-0.5 font-display text-[26px] font-extrabold tabular-nums',
          highlight && value > 0 ? 'text-brand-700' : 'text-number',
        )}
      >
        {value}
      </p>
    </Card>
  )
}

const AVATAR_COLORS = [
  'bg-gradient-to-br from-[#1f8fd6] to-[#1653ad] text-white',
  'bg-gradient-to-br from-[#7aa7ff] to-[#1653ad] text-white',
  'bg-gradient-to-br from-[#ffd08a] to-[#d9822b] text-[#2a1600]',
  'bg-gradient-to-br from-[#ffc6dc] to-[#e889b0] text-[#3b0a20]',
  'bg-gradient-to-br from-[#b7f5c9] to-[#2f9e6a] text-[#06281a]',
  'bg-gradient-to-br from-[#9feaff] to-[#2a8fb8] text-[#04131f]',
]

/** Initials in a coloured circle. The same name always gets the same colour. */
export function Avatar({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  const initials =
    name
      .replace(/^@/, '')
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || '?'
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return (
    <span
      aria-hidden
      className={clsx(
        'grid shrink-0 place-items-center rounded-full font-semibold',
        size === 'lg' ? 'size-11 text-base' : 'size-9 text-sm',
        AVATAR_COLORS[hash % AVATAR_COLORS.length],
      )}
    >
      {initials}
    </span>
  )
}
