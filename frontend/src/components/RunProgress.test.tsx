import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { SearchRun } from '../lib/types'
import { RunProgress } from './RunProgress'

const run: SearchRun = {
  id: 1,
  campaign_id: 1,
  status: 'running',
  source_stats: {},
  posts_found: 349,
  posts_new: 341,
  posts_analyzed: 120,
  posts_drafted: 0,
  error: null,
  triage_error: null,
  started_at: '2026-11-30T21:56:00Z',
  finished_at: null,
  created_at: '2026-11-30T21:56:00Z',
}

describe('RunProgress', () => {
  it('shows how many of the new posts are sorted while the search runs', () => {
    render(<RunProgress run={run} />)
    expect(screen.getByText('120 of 341 analysed')).toBeInTheDocument()
  })

  it('shows the total once the search has finished', () => {
    render(<RunProgress run={{ ...run, status: 'completed', posts_analyzed: 341 }} />)
    expect(screen.getByText('341 analysed')).toBeInTheDocument()
  })
})
