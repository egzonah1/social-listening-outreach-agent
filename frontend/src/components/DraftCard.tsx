import clsx from 'clsx'
import { AlertTriangle, Check, Copy, Heart, Lightbulb, MessageCircle, ShieldCheck, X, Zap } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button } from './ui'
import type { Draft } from '../lib/types'

// A name, an icon and a one-line hint for each reply style, so the drafts are easy to tell apart.
// Only the "insurance" draft mentions the sender's job; the others are purely friendly.
const TONES: Record<string, { label: string; icon: typeof Heart; hint: string }> = {
  warm: { label: 'Warm', icon: Heart, hint: 'Personal and kind' },
  helpful: { label: 'Helpful', icon: Lightbulb, hint: 'Practical and supportive' },
  brief: { label: 'Brief', icon: Zap, hint: 'Short and light' },
  insurance: { label: 'With insurance', icon: ShieldCheck, hint: 'Mentions that you work in insurance' },
  supportive: { label: 'Supportive', icon: Heart, hint: 'Kindness only, no offer' },
}

interface Props {
  draft: Draft
  limit: number
  onSave: (text: string) => Promise<unknown>
  onApprove: () => Promise<unknown>
  onReject: () => Promise<unknown>
}

type Action = 'approve' | 'reject' | 'save'

/**
 * One suggested reply. The person can edit it; the server re-runs the
 * guardrail checks on every save and returns fresh warnings.
 */
export function DraftCard({ draft, limit, onSave, onApprove, onReject }: Props) {
  const [text, setText] = useState(draft.text)
  const [copied, setCopied] = useState(false)
  // Which button on this card was clicked. Only this card shows a spinner and waits;
  // the other drafts stay usable, because several replies may be approved.
  const [action, setAction] = useState<Action | null>(null)
  const working = action !== null
  const editable = draft.status === 'suggested'
  const dirty = text !== draft.text
  const tooLong = text.length > limit
  const toneInfo = TONES[draft.tone]
  const ToneIcon = toneInfo?.icon ?? MessageCircle

  async function run(name: Action, task: () => Promise<unknown>) {
    setAction(name)
    try {
      await task()
    } catch {
      // The page shows the error above the drafts.
    } finally {
      setAction(null)
    }
  }

  function approve() {
    return run('approve', async () => {
      if (dirty) await onSave(text) // never approve text the server hasn't checked
      await onApprove()
    })
  }

  async function copy() {
    await navigator.clipboard.writeText(draft.text)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <article
      className={clsx(
        'glass-card rounded-2xl p-4',
        draft.status === 'approved' &&
          'border-brand-700! shadow-[0_0_0_1px_#1f6fe0,0_0_18px_rgba(79,216,255,0.25)]!',
        draft.status === 'rejected' && 'opacity-60',
      )}
    >
      <header className="mb-2 flex items-center gap-2">
        <ToneIcon className="size-4 text-brand-700" aria-hidden />
        <h3 className="text-sm font-semibold">{toneInfo?.label ?? draft.tone}</h3>
        {toneInfo && <span className="hidden text-xs text-slate-400 sm:inline">{toneInfo.hint}</span>}
        {draft.status === 'approved' && <Badge tone="green">Approved</Badge>}
        {draft.status === 'rejected' && <Badge>Rejected</Badge>}
        {draft.text !== draft.original_text && <Badge tone="blue">Edited by a person</Badge>}
        <span
          className={clsx('ml-auto text-xs tabular-nums', tooLong ? 'text-red-700' : 'text-slate-500')}
        >
          {text.length}/{limit}
        </span>
      </header>

      {editable ? (
        <textarea
          aria-label={`${draft.tone} reply`}
          className="block min-h-24 w-full resize-y rounded-lg border-0 p-2.5 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-brand-600"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      ) : (
        <p className="whitespace-pre-wrap rounded-xl bg-[#f5f9ff] p-2.5 text-sm ring-1 ring-[#e3ebf6]">{draft.text}</p>
      )}

      {draft.warnings.length > 0 && (
        <ul className="mt-2 space-y-1" aria-label="Guardrail warnings">
          {draft.warnings.map((warning) => (
            <li key={warning} className="flex items-start gap-1.5 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {warning}
            </li>
          ))}
        </ul>
      )}
      {dirty && (
        <p className="mt-2 text-xs text-slate-500">Unsaved edit: warnings update when you save.</p>
      )}

      <footer className="mt-3 flex flex-wrap gap-2">
        {editable && (
          <>
            <Button
              size="sm"
              icon={<Check className="size-3.5" />}
              loading={action === 'approve'}
              onClick={() => void approve()}
              disabled={working || tooLong || !text.trim()}
            >
              Approve
            </Button>
            {dirty && (
              <Button
                size="sm"
                variant="secondary"
                loading={action === 'save'}
                disabled={working}
                onClick={() => void run('save', () => onSave(text))}
              >
                Save edit
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              icon={<X className="size-3.5" />}
              loading={action === 'reject'}
              disabled={working}
              onClick={() => void run('reject', onReject)}
            >
              Reject
            </Button>
          </>
        )}
        {draft.status === 'approved' && (
          <Button size="sm" variant="secondary" icon={<Copy className="size-3.5" />} onClick={() => void copy()}>
            {copied ? 'Copied' : 'Copy text'}
          </Button>
        )}
      </footer>
    </article>
  )
}
