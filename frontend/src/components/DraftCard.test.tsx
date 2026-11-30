import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Draft } from '../lib/types'
import { DraftCard } from './DraftCard'

const draft: Draft = {
  id: 1,
  tone: 'warm',
  text: 'Congratulations on the new baby!',
  original_text: 'Congratulations on the new baby!',
  status: 'suggested',
  warnings: ['Mentions insurance without saying you work in it.'],
  approved_at: null,
  created_at: '2026-11-26T10:00:00Z',
  updated_at: '2026-11-26T10:00:00Z',
}

describe('DraftCard', () => {
  it('shows guardrail warnings and the character count', () => {
    render(<DraftCard draft={draft} limit={300} busy={false} onSave={vi.fn()} onApprove={vi.fn()} onReject={vi.fn()} />)

    expect(screen.getByText(/without saying you work in it/)).toBeInTheDocument()
    expect(screen.getByText('32/300')).toBeInTheDocument()
  })

  it('saves an edit before approving it', async () => {
    const calls: string[] = []
    const onSave = vi.fn(async () => calls.push('save'))
    const onApprove = vi.fn(async () => calls.push('approve'))
    const user = userEvent.setup()
    render(<DraftCard draft={draft} limit={300} busy={false} onSave={onSave} onApprove={onApprove} onReject={vi.fn()} />)

    await user.type(screen.getByLabelText('warm reply'), ' 🎉')
    await user.click(screen.getByRole('button', { name: 'Approve' }))

    expect(onSave).toHaveBeenCalledWith('Congratulations on the new baby! 🎉')
    expect(calls).toEqual(['save', 'approve'])
  })

  it('blocks approving a reply that is too long for the platform', async () => {
    const user = userEvent.setup()
    render(<DraftCard draft={draft} limit={10} busy={false} onSave={vi.fn()} onApprove={vi.fn()} onReject={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
    await user.clear(screen.getByLabelText('warm reply'))
    await user.type(screen.getByLabelText('warm reply'), 'Congrats!')
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled()
  })

  it('shows the spinner only on the card that was clicked', async () => {
    const user = userEvent.setup()
    const never = () => new Promise(() => {})
    const { rerender } = render(
      <>
        <DraftCard draft={draft} limit={300} busy={false} onSave={vi.fn()} onApprove={never} onReject={vi.fn()} />
        <DraftCard draft={{ ...draft, id: 2, tone: 'brief' }} limit={300} busy={false} onSave={vi.fn()} onApprove={vi.fn()} onReject={vi.fn()} />
      </>,
    )

    const [first] = screen.getAllByRole('button', { name: 'Approve' })
    if (!first) throw new Error('no Approve button')
    await user.click(first)
    // The page now marks every card busy while the request runs.
    rerender(
      <>
        <DraftCard draft={draft} limit={300} busy onSave={vi.fn()} onApprove={never} onReject={vi.fn()} />
        <DraftCard draft={{ ...draft, id: 2, tone: 'brief' }} limit={300} busy onSave={vi.fn()} onApprove={vi.fn()} onReject={vi.fn()} />
      </>,
    )

    const [clicked, other] = screen.getAllByRole('button', { name: 'Approve' })
    expect(clicked).toHaveAttribute('aria-busy', 'true')
    expect(other).not.toHaveAttribute('aria-busy')
    expect(other).toBeDisabled()
  })

  it('cannot edit a draft that was already approved', () => {
    render(
      <DraftCard draft={{ ...draft, status: 'approved' }} limit={300} busy={false} onSave={vi.fn()} onApprove={vi.fn()} onReject={vi.fn()} />,
    )

    expect(screen.queryByLabelText('warm reply')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy text' })).toBeInTheDocument()
  })

  it('labels the insurance draft so it is clear which reply mentions your job', () => {
    render(
      <DraftCard
        draft={{ ...draft, tone: 'insurance', warnings: [] }}
        limit={300}
        busy={false}
        onSave={vi.fn()}
        onApprove={vi.fn()}
        onReject={vi.fn()}
      />,
    )

    expect(screen.getByRole('heading', { name: 'With insurance' })).toBeInTheDocument()
    expect(screen.getByText('Mentions that you work in insurance')).toBeInTheDocument()
    expect(screen.getByLabelText('insurance reply')).toBeInTheDocument()
  })
})
