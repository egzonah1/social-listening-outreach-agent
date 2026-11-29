import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CampaignForm } from './CampaignForm'

function setup() {
  const onSubmit = vi.fn()
  render(<CampaignForm onSubmit={onSubmit} onCancel={() => {}} submitting={false} error={null} />)
  return { onSubmit, user: userEvent.setup() }
}

describe('CampaignForm', () => {
  it('shows what is missing instead of submitting an empty form', async () => {
    const { onSubmit, user } = setup()

    await user.click(screen.getByRole('button', { name: 'Create campaign' }))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('Give the campaign a name.')).toBeInTheDocument()
    expect(screen.getByText('Add at least one keyword.')).toBeInTheDocument()
  })

  it('suggests keywords for a life event and submits a valid campaign', async () => {
    const { onSubmit, user } = setup()

    await user.type(screen.getByLabelText('Campaign name'), 'New parents')
    await user.click(screen.getByRole('button', { name: 'New baby' }))
    await user.type(screen.getByLabelText(/Keywords and hashtags/), '#babyboy{Enter}')
    await user.click(screen.getByRole('button', { name: 'Remove first baby' }))
    await user.click(screen.getByRole('button', { name: 'Create campaign' }))

    expect(onSubmit).toHaveBeenCalledWith({
      name: 'New parents',
      keywords: ['new baby', 'baby arrived', '#newborn', '#babyboy'],
      life_events: ['new_baby'],
      sources: ['bluesky', 'mastodon'],
      language: 'en',
    })
  })
  it('searches Bluesky and Mastodon by default, and Mastodon can be unticked', async () => {
    const { onSubmit, user } = setup()

    await user.type(screen.getByLabelText('Campaign name'), 'Home buyers')
    await user.type(screen.getByLabelText(/Keywords and hashtags/), '#firsthome{Enter}')
    expect(screen.getByRole('checkbox', { name: /Bluesky/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Mastodon/ })).toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: /Mastodon/ }))
    await user.click(screen.getByRole('button', { name: 'Create campaign' }))

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ sources: ['bluesky'] }),
    )
  })

  it('allows 20 keywords and says which suggestions did not fit', async () => {
    const { user } = setup()
    const input = screen.getByLabelText(/Keywords and hashtags/)

    for (let i = 1; i <= 18; i++) await user.type(input, `word ${i}{Enter}`)
    await user.click(screen.getByRole('button', { name: 'New baby' }))

    expect(screen.getByText('Keywords and hashtags (20/20)')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Keyword limit reached (20), so these were not added: #newborn, first baby.',
    )
    expect(input).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Remove word 1' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(input).toBeEnabled()
  })

  it('starts from the current values when editing and saves the changes', async () => {
    const onSubmit = vi.fn()
    render(
      <CampaignForm
        initial={{
          name: 'New parents',
          keywords: ['new baby'],
          life_events: ['new_baby'],
          sources: ['sample'],
          language: 'en',
        }}
        submitLabel="Save changes"
        onSubmit={onSubmit}
        onCancel={() => {}}
        submitting={false}
        error={null}
      />,
    )
    const user = userEvent.setup()

    expect(screen.getByLabelText('Campaign name')).toHaveValue('New parents')
    expect(screen.getByRole('button', { name: 'New baby' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('checkbox', { name: /Sample/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Bluesky/ })).not.toBeChecked()
    expect(screen.queryByRole('button', { name: 'Create campaign' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'New home' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'New parents',
        life_events: ['new_baby', 'home_purchase'],
        sources: ['sample'],
      }),
    )
    const { keywords } = onSubmit.mock.lastCall?.[0] ?? {}
    expect(keywords).toContain('new baby')
    expect(keywords.length).toBeGreaterThan(1) // ticking New home added its suggested keywords
  })

  it("removes an event's suggested keywords when it is unticked, but keeps typed ones", async () => {
    const { onSubmit, user } = setup()

    await user.type(screen.getByLabelText('Campaign name'), 'Families')
    await user.type(screen.getByLabelText(/Keywords and hashtags/), 'first home{Enter}')
    await user.click(screen.getByRole('button', { name: 'New baby' }))
    await user.click(screen.getByRole('button', { name: 'New home' }))
    await user.click(screen.getByRole('button', { name: 'New home' }))
    await user.click(screen.getByRole('button', { name: 'Create campaign' }))

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        // "first home" was typed, so it stays; the other New home suggestions are gone.
        keywords: ['first home', 'new baby', 'baby arrived', '#newborn', 'first baby'],
        life_events: ['new_baby'],
      }),
    )
  })
})
