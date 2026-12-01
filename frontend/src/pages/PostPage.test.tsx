import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PostPage } from './PostPage'

const draft = (id: number, tone: string) => ({
  id,
  tone,
  text: `A friendly ${tone} reply.`,
  original_text: `A friendly ${tone} reply.`,
  status: 'suggested',
  warnings: [],
  approved_at: null,
  created_at: '2026-11-30T15:45:05Z',
  updated_at: '2026-11-30T15:45:05Z',
})

const post = {
  id: 178,
  campaign_id: 7,
  platform: 'bluesky',
  url: 'https://bsky.app/profile/maya.bsky.social/post/1',
  author_handle: 'maya.bsky.social',
  author_display_name: 'Maya R.',
  text: 'We brought our daughter home from the hospital yesterday.',
  language: 'en',
  posted_at: '2026-11-30T12:44:45Z',
  like_count: 0,
  reply_count: 0,
  repost_count: 0,
  matched_keyword: 'new baby',
  is_sample: false,
  different_event: false,
  replies_limited: false,
  status: 'drafted',
  analysis: {
    relevance: 90,
    life_event: 'new_baby',
    sensitivity: 'low',
    recommendation: 'engage',
    reason: 'A new baby.',
    summary: 'Parents brought their baby home.',
    model: 'gemini',
  },
  drafts: [draft(1, 'warm'), draft(2, 'helpful'), draft(3, 'brief'), draft(4, 'insurance')],
  audit: [],
}

function respond(body: unknown) {
  return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))
}

afterEach(() => vi.unstubAllGlobals())

describe('PostPage', () => {
  it('approving one draft shows a spinner on that draft only and leaves the others usable', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('/approve')) return new Promise<Response>(() => {}) // still waiting
      return respond(post)
    })
    vi.stubGlobal('fetch', fetchMock)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/posts/178']}>
          <Routes>
            <Route path="/posts/:postId" element={<PostPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    const user = userEvent.setup()

    const buttons = await screen.findAllByRole('button', { name: 'Approve' })
    expect(buttons).toHaveLength(4)
    const [warm, ...others] = buttons
    if (!warm) throw new Error('no Approve button')
    await user.click(warm)

    expect(fetchMock).toHaveBeenCalledWith('/api/drafts/1/approve', expect.anything())
    expect(warm).toHaveAttribute('aria-busy', 'true')
    for (const button of others) {
      expect(button).not.toHaveAttribute('aria-busy')
      expect(button).toBeEnabled()
    }
  })

  it('offers "Sort again with AI" only for posts sorted by the backup rules', async () => {
    const byRules = { ...post, analysis: { ...post.analysis, model: 'rules' } }
    let answer = byRules // the AI is still busy the first time
    const fetchMock = vi.fn((url: string) => {
      if (url.endsWith('/analyze')) return respond(answer)
      return respond(byRules)
    })
    vi.stubGlobal('fetch', fetchMock)
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Sort again with AI' }))
    expect(fetchMock).toHaveBeenCalledWith('/api/posts/178/analyze', expect.objectContaining({ method: 'POST' }))
    expect(await screen.findByText('The AI is still busy. Try again in a few minutes.')).toBeInTheDocument()

    answer = post // now the AI answers
    await user.click(screen.getByRole('button', { name: 'Sort again with AI' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Sort again with AI' })).not.toBeInTheDocument())
    expect(screen.queryByText(/The AI is still busy/)).not.toBeInTheDocument()
  })

  it('shows no "Sort again" button when the AI sorted the post', async () => {
    vi.stubGlobal('fetch', vi.fn(() => respond(post)))
    renderPage()

    expect(await screen.findByText('Parents brought their baby home.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sort again with AI' })).not.toBeInTheDocument()
  })
})

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/posts/178']}>
        <Routes>
          <Route path="/posts/:postId" element={<PostPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
