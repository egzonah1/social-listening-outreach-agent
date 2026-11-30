import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Download, Pencil, Play, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CampaignForm } from '../components/CampaignForm'
import { PostRow } from '../components/PostRow'
import { RunProgress } from '../components/RunProgress'
import { PostListSkeleton } from '../components/Skeletons'
import { Badge, Button, Card, EmptyState, ErrorBox, Spinner, StatTile, selectClass } from '../components/ui'
import { api } from '../lib/api'
import { LIFE_EVENTS, PLATFORMS, POST_STATUS } from '../lib/labels'
import { isActive } from '../lib/run'
import type { Campaign, CampaignInput, LifeEvent, PostFilters, PostStatus } from '../lib/types'

const PAGE_SIZE = 20
const POLL_MS = 2000

export function CampaignPage() {
  const campaignId = Number(useParams().campaignId)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editing, setEditing] = useState(false)
  const [savedNote, setSavedNote] = useState<string | null>(null)
  const [filters, setFilters] = useState<PostFilters>({ sort: 'relevance' })
  const [page, setPage] = useState(0)

  const campaign = useQuery({
    queryKey: ['campaign', campaignId],
    queryFn: () => api.campaign(campaignId),
  })
  const runs = useQuery({
    queryKey: ['runs', campaignId],
    queryFn: () => api.runs(campaignId),
    // Poll while a search is running, so progress and new posts appear live.
    refetchInterval: (query) => (isActive(query.state.data?.[0]) ? POLL_MS : false),
  })
  const latestRun = runs.data?.[0]
  const running = isActive(latestRun)

  const posts = useQuery({
    queryKey: ['posts', campaignId, filters, page],
    queryFn: () => api.posts(campaignId, filters, PAGE_SIZE, page * PAGE_SIZE),
    placeholderData: keepPreviousData,
    refetchInterval: running ? POLL_MS : false,
  })
  // Counts for the life event filter: the inbox filters except the event itself.
  // The key starts with 'posts', so it refreshes whenever the posts do.
  const countFilters = { status: filters.status, include_do_not_contact: filters.include_do_not_contact }
  const eventCounts = useQuery({
    queryKey: ['posts', campaignId, 'event-counts', countFilters],
    queryFn: () => api.lifeEventCounts(campaignId, countFilters),
    placeholderData: keepPreviousData,
    refetchInterval: running ? POLL_MS : false,
  })
  const stats = useQuery({
    queryKey: ['stats', campaignId],
    queryFn: () => api.stats(campaignId),
    refetchInterval: running ? POLL_MS : false,
  })

  // When a run finishes, refresh everything once more.
  const finishedId = latestRun && !running ? latestRun.id : undefined
  useEffect(() => {
    if (finishedId === undefined) return
    void queryClient.invalidateQueries({ queryKey: ['posts', campaignId] })
    void queryClient.invalidateQueries({ queryKey: ['stats', campaignId] })
  }, [finishedId, campaignId, queryClient])

  const start = useMutation({
    mutationFn: () => api.startRun(campaignId),
    onSuccess: () => {
      setSavedNote(null)
      void queryClient.invalidateQueries({ queryKey: ['runs', campaignId] })
    },
  })
  const update = useMutation({
    mutationFn: (input: CampaignInput) => api.updateCampaign(campaignId, input),
    onSuccess: (saved, input) => {
      const before = campaign.data
      queryClient.setQueryData(['campaign', campaignId], saved)
      void queryClient.invalidateQueries({ queryKey: ['overview'] })
      setEditing(false)
      setSavedNote(
        before && searchChanged(before, input)
          ? 'Changes saved. Click Run search to look for posts with the new settings.'
          : 'Changes saved.',
      )
    },
  })
  const exportCsv = useMutation({ mutationFn: () => api.exportApproved(campaignId) })
  const remove = useMutation({
    mutationFn: () => api.deleteCampaign(campaignId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['campaign', campaignId] })
      void queryClient.invalidateQueries({ queryKey: ['overview'] })
      navigate('/')
    },
  })

  function updateFilter(change: Partial<PostFilters>) {
    setFilters({ ...filters, ...change })
    setPage(0)
  }

  if (campaign.isPending) return <Spinner label="Loading campaign…" />
  if (campaign.isError) return <ErrorBox error={campaign.error} />
  const c = campaign.data
  const total = posts.data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const s = stats.data
  const hasPosts = (s?.total_posts ?? 0) > 0
  const approvedCount = (s?.by_status.approved ?? 0) + (s?.by_status.replied ?? 0)

  return (
    <div className="space-y-6">
      <div className="page-hero pb-2">
        <Link to="/" className="back-link inline-flex items-center gap-1 text-sm">
          <ArrowLeft className="size-4" /> Campaigns
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1>{c.name}</h1>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {c.life_events.map((event) => (
                <Badge key={event} tone="brand">
                  {LIFE_EVENTS[event]}
                </Badge>
              ))}
              {c.keywords.map((k) => (
                <Badge key={k}>{k}</Badge>
              ))}
              {c.sources.map((source) => (
                <Badge key={source} tone="blue">
                  {PLATFORMS[source]}
                </Badge>
              ))}
            </div>
          </div>
          {confirmDelete ? (
            <div className="on-light flex flex-wrap items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900 ring-1 ring-red-200">
              Delete "{c.name}" and its {s?.total_posts ?? 0} posts? This can't be undone.
              <Button size="sm" variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
                Yes, delete campaign
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="ghost"
                icon={<Trash2 className="size-4" />}
                aria-label="Delete campaign"
                title="Delete campaign"
                onClick={() => setConfirmDelete(true)}
              />
              <Button
                variant="secondary"
                icon={<Pencil className="size-4" />}
                disabled={editing || running}
                title={running ? 'Wait for the search to finish' : 'Change the name, life events, keywords or sources'}
                onClick={() => {
                  update.reset()
                  setSavedNote(null)
                  setEditing(true)
                }}
              >
                Edit
              </Button>
              <Button
                variant="secondary"
                icon={<Download className="size-4" />}
                loading={exportCsv.isPending}
                disabled={approvedCount === 0}
                title={approvedCount === 0 ? 'Approve a reply first' : 'Approved replies as a spreadsheet (CSV)'}
                onClick={() => exportCsv.mutate()}
              >
                Export approved
              </Button>
              <Button
                icon={<Play className="size-4" />}
                loading={start.isPending || running}
                onClick={() => start.mutate()}
              >
                {running ? 'Searching…' : 'Run search'}
              </Button>
            </div>
          )}
        </div>
      </div>

      {editing && (
        <Card className="p-5">
          <h2 className="mb-4 text-base font-semibold">Edit campaign</h2>
          <CampaignForm
            initial={c}
            submitLabel="Save changes"
            submitting={update.isPending}
            error={update.error}
            onCancel={() => setEditing(false)}
            onSubmit={(input) => update.mutate(input)}
          />
        </Card>
      )}
      {savedNote && (
        <p role="status" className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800 ring-1 ring-brand-100">
          {savedNote}
        </p>
      )}

      {start.isError && <ErrorBox error={start.error} />}
      {exportCsv.isError && <ErrorBox error={exportCsv.error} />}
      {remove.isError && <ErrorBox error={remove.error} />}
      {latestRun && <RunProgress run={latestRun} />}

      {s && s.total_posts > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label="Posts collected" value={s.total_posts} />
          <StatTile label="Worth a reply" value={s.by_recommendation.engage ?? 0} />
          <StatTile label="Supportive only" value={s.by_recommendation.supportive_only ?? 0} />
          <StatTile label="Approved replies" value={approvedCount} />
        </div>
      )}

      <section className="space-y-3" aria-labelledby="inbox-title">
        <div className="glass-card flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3">
          <h2 id="inbox-title" className="mr-auto font-display text-lg font-extrabold text-ink">
            Review inbox <span className="font-sans text-sm font-normal text-ink-muted">({total})</span>
          </h2>
          {hasPosts && (
            <>
              <select
                aria-label="Life event"
                className={selectClass}
                value={filters.life_event ?? ''}
                onChange={(e) => updateFilter({ life_event: e.target.value as LifeEvent | '' })}
              >
                <option value="">All life events</option>
                {eventOptions(eventCounts.data ?? {}, filters.life_event).map(({ value, label, count }) => (
                  <option key={value} value={value}>
                    {label} ({count})
                  </option>
                ))}
              </select>
              <select
                aria-label="Status"
                className={selectClass}
                value={filters.status ?? ''}
                onChange={(e) => updateFilter({ status: e.target.value as PostStatus | '' })}
              >
                <option value="">Any status</option>
                {Object.entries(POST_STATUS).map(([value, { label }]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Sort"
                className={selectClass}
                value={filters.sort}
                onChange={(e) => updateFilter({ sort: e.target.value as 'relevance' | 'newest' })}
              >
                <option value="relevance">Most relevant first</option>
                <option value="newest">Newest first</option>
              </select>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  className="accent-brand-700"
                  checked={filters.include_do_not_contact ?? false}
                  onChange={(e) => updateFilter({ include_do_not_contact: e.target.checked })}
                />
                Show posts the AI skipped
              </label>
            </>
          )}
        </div>

        {posts.isPending && <PostListSkeleton />}
        {posts.isError && <ErrorBox error={posts.error} onRetry={() => void posts.refetch()} />}
        {posts.data?.items.length === 0 && (
          <EmptyState title={latestRun ? 'No posts match' : 'No posts yet'}>
            {latestRun
              ? 'Try other filters, or show the posts the AI skipped.'
              : 'Run a search to collect public posts for this campaign.'}
          </EmptyState>
        )}
        <ul className="grid gap-3">
          {posts.data?.items.map((post) => (
            <li key={post.id}>
              <PostRow post={post} />
            </li>
          ))}
        </ul>

        {pages > 1 && (
          <nav className="flex items-center justify-between text-sm" aria-label="Pages">
            <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <span className="text-slate-500">
              Page {page + 1} of {pages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page + 1 >= pages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </nav>
        )}
      </section>
    </div>
  )
}

/** New keywords, sources or language only find posts after another search. */
function searchChanged(before: Campaign, after: CampaignInput): boolean {
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))
  return (
    !same(before.keywords, after.keywords) ||
    !same(before.sources, after.sources) ||
    before.language !== after.language
  )
}

/**
 * The life event filter lists only events that have posts with the current filters,
 * in the usual order. The selected event stays listed even at 0, so the select never
 * shows a value that isn't one of its options.
 */
function eventOptions(counts: Partial<Record<LifeEvent, number>>, selected: LifeEvent | '' | undefined) {
  return (Object.entries(LIFE_EVENTS) as [LifeEvent, string][])
    .map(([value, label]) => ({ value, label, count: counts[value] ?? 0 }))
    .filter(({ value, count }) => count > 0 || value === selected)
}
