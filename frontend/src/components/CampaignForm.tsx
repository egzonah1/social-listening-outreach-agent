import clsx from 'clsx'
import { X } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { KEYWORD_PRESETS, LIFE_EVENTS, PLATFORMS } from '../lib/labels'
import type { CampaignInput, LifeEvent, Platform } from '../lib/types'
import { Button, ErrorBox, Field, inputClass } from './ui'

const PICKABLE_EVENTS = Object.keys(KEYWORD_PRESETS) as LifeEvent[]
const SOURCES: { value: Platform; hint: string }[] = [
  { value: 'bluesky', hint: 'Real public posts via the official Bluesky API' },
  { value: 'mastodon', hint: 'Searches your keywords as hashtags via the official Mastodon API' },
  { value: 'sample', hint: 'Hand-written demo posts, clearly labelled' },
]
const MAX_KEYWORDS = 20 // the server checks the same limit

/** Keywords suggested by any of these life events. */
function suggestedBy(events: LifeEvent[]): Set<string> {
  return new Set(events.flatMap((event) => KEYWORD_PRESETS[event] ?? []))
}

interface Props {
  /** Values to start from when editing a campaign; a new campaign starts empty. */
  initial?: CampaignInput
  submitLabel?: string
  onSubmit: (input: CampaignInput) => void
  onCancel: () => void
  submitting: boolean
  error: unknown
}

/** Validates in the browser for quick feedback; the server validates again. */
export function CampaignForm({
  initial,
  submitLabel = 'Create campaign',
  onSubmit,
  onCancel,
  submitting,
  error,
}: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [events, setEvents] = useState<LifeEvent[]>(initial?.life_events ?? [])
  const [keywords, setKeywords] = useState<string[]>(initial?.keywords ?? [])
  // Keywords the user typed in. Unticking a life event never removes these. When
  // editing, a saved keyword no ticked event suggests must have been typed.
  const [typed, setTyped] = useState<Set<string>>(() => {
    const suggested = suggestedBy(initial?.life_events ?? [])
    return new Set((initial?.keywords ?? []).filter((k) => !suggested.has(k)))
  })
  const [draftKeyword, setDraftKeyword] = useState('')
  const [skipped, setSkipped] = useState<string[]>([])
  const [sources, setSources] = useState<Platform[]>(initial?.sources ?? ['bluesky', 'mastodon'])
  const [touched, setTouched] = useState(false)

  const problems = {
    name: name.trim() ? undefined : 'Give the campaign a name.',
    keywords: keywords.length ? undefined : 'Add at least one keyword.',
    sources: sources.length ? undefined : 'Pick at least one source.',
  }
  const valid = !problems.name && !problems.keywords && !problems.sources

  function addKeywords(words: string[]) {
    const next = [...keywords]
    const left: string[] = []
    for (const word of words.map((w) => w.trim()).filter((w) => w.length >= 2)) {
      if (next.includes(word)) continue
      if (next.length < MAX_KEYWORDS) next.push(word)
      else left.push(word)
    }
    setKeywords(next)
    // Say which suggestions did not fit, instead of dropping them silently.
    setSkipped(left)
  }

  function removeKeyword(word: string) {
    setKeywords(keywords.filter((k) => k !== word))
    setTyped((current) => {
      const next = new Set(current)
      next.delete(word)
      return next
    })
    setSkipped([])
  }

  function typeKeyword(word: string) {
    const clean = word.trim()
    if (clean.length < 2) return
    setTyped((current) => new Set(current).add(clean))
    addKeywords([clean])
  }

  function toggleEvent(event: LifeEvent) {
    if (!events.includes(event)) {
      setEvents([...events, event])
      addKeywords(KEYWORD_PRESETS[event] ?? [])
      return
    }
    const remaining = events.filter((e) => e !== event)
    setEvents(remaining)
    // Take back this event's suggestions, unless the user typed them or another
    // ticked event suggests them too.
    const keep = suggestedBy(remaining)
    const remove = new Set(
      (KEYWORD_PRESETS[event] ?? []).filter((k) => !typed.has(k) && !keep.has(k)),
    )
    setKeywords((current) => current.filter((k) => !remove.has(k)))
    setSkipped([])
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (!valid) return
    onSubmit({
      name: name.trim(),
      keywords,
      life_events: events,
      sources,
      language: initial?.language ?? 'en',
    })
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Field
        label="Campaign name"
        htmlFor="campaign-name"
        error={touched ? problems.name : undefined}
      >
        <input
          id="campaign-name"
          className={inputClass}
          value={name}
          maxLength={120}
          placeholder="e.g. New parents, November"
          onChange={(e) => setName(e.target.value)}
        />
      </Field>

      <Field label="Life events" hint="Picking one adds suggested keywords. You can remove any.">
        <div className="flex flex-wrap gap-2">
          {PICKABLE_EVENTS.map((event) => (
            <button
              key={event}
              type="button"
              aria-pressed={events.includes(event)}
              onClick={() => toggleEvent(event)}
              className={clsx(
                'rounded-full px-3 py-1 text-sm ring-1 transition-colors',
                events.includes(event)
                  ? 'bg-brand-700 text-white ring-brand-700'
                  : 'bg-white text-ink ring-[rgba(20,40,80,0.18)] hover:bg-brand-50',
              )}
            >
              {LIFE_EVENTS[event]}
            </button>
          ))}
        </div>
      </Field>

      <Field
        label={`Keywords and hashtags (${keywords.length}/${MAX_KEYWORDS})`}
        htmlFor="keyword-input"
        hint="Press Enter to add. Each keyword is searched separately."
        error={touched ? problems.keywords : undefined}
      >
        <div className="flex flex-wrap gap-1.5">
          {keywords.map((word) => (
            <span
              key={word}
              className="inline-flex items-center gap-1 rounded-full bg-[#fff1d6] px-2.5 py-1 text-sm text-[#8a5500]"
            >
              {word}
              <button
                type="button"
                aria-label={`Remove ${word}`}
                className="text-[#8a5500]/80 hover:text-[#5c3900]"
                onClick={() => removeKeyword(word)}
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
        {skipped.length > 0 && (
          <p role="status" className="text-xs text-amber-800">
            Keyword limit reached ({MAX_KEYWORDS}), so these were not added: {skipped.join(', ')}.
            Remove a keyword to make room.
          </p>
        )}
        <input
          id="keyword-input"
          className={inputClass}
          value={draftKeyword}
          disabled={keywords.length >= MAX_KEYWORDS}
          placeholder={keywords.length >= MAX_KEYWORDS ? 'Keyword limit reached' : 'e.g. #newhome'}
          onChange={(e) => setDraftKeyword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault()
              typeKeyword(draftKeyword)
              setDraftKeyword('')
            }
          }}
          onBlur={() => {
            if (draftKeyword.trim()) {
              typeKeyword(draftKeyword)
              setDraftKeyword('')
            }
          }}
        />
      </Field>

      <Field label="Sources" error={touched ? problems.sources : undefined}>
        <div className="grid gap-2 sm:grid-cols-3">
          {SOURCES.map(({ value, hint }) => (
            <label
              key={value}
              className="group flex cursor-pointer items-start gap-3 rounded-2xl bg-white p-3 ring-1 ring-[rgba(20,40,80,0.18)] hover:bg-brand-50 has-[:checked]:bg-brand-700 has-[:checked]:text-white has-[:checked]:ring-brand-700"
            >
              <input
                type="checkbox"
                className="mt-0.5 accent-white"
                checked={sources.includes(value)}
                onChange={(e) =>
                  setSources(
                    e.target.checked ? [...sources, value] : sources.filter((s) => s !== value),
                  )
                }
              />
              <span>
                <span className="block text-sm font-medium">{PLATFORMS[value]}</span>
                <span className="block text-xs text-ink-muted group-has-[:checked]:text-white/85">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </Field>

      {Boolean(error) && <ErrorBox error={error} />}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
