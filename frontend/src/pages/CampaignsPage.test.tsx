import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CampaignsPage } from './CampaignsPage'

afterEach(() => vi.unstubAllGlobals())

describe('CampaignsPage', () => {
  it('closes the new campaign form with the back link', async () => {
    // The overview never loads here; this test is only about the form.
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <CampaignsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'New campaign' }))
    expect(screen.getByLabelText('Campaign name')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.queryByLabelText('Campaign name')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New campaign' })).toBeInTheDocument()
  })
})
