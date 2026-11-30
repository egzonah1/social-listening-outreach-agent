import { useQuery } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { api } from '../lib/api'
import { AccessGate } from './AccessGate'
import { LifeOrbit } from './LifeOrbit'
import { Spinner } from './ui'

function navClass({ isActive }: { isActive: boolean }) {
  return isActive
    ? 'whitespace-nowrap border-b-2 border-glow py-1 text-sm font-medium text-night'
    : 'whitespace-nowrap border-b-2 border-transparent py-1 text-sm text-night/75 hover:text-night'
}

export function Layout() {
  const meta = useQuery({ queryKey: ['meta'], queryFn: api.meta, staleTime: Infinity })

  return (
    <div className="app-shell relative flex min-h-screen flex-col overflow-x-clip">
      <LifeOrbit className="corner-orbit" />

      <header className="relative z-10">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-2 whitespace-nowrap font-display text-base font-extrabold text-night sm:text-lg"
          >
            <span className="logo-dot" aria-hidden />
            Outreach Agent
          </Link>
          <nav className="ml-1 flex gap-3 sm:ml-7 sm:gap-5" aria-label="Main">
            <NavLink to="/" end className={navClass}>
              Overview
            </NavLink>
            <NavLink to="/do-not-contact" className={navClass}>
              Blocked authors
            </NavLink>
          </nav>
          <span
            className="ml-auto hidden items-center gap-1.5 rounded-full bg-[rgba(6,16,28,0.55)] px-2.5 py-1 text-xs font-medium text-night ring-1 ring-white/25 backdrop-blur sm:inline-flex"
            title="Every reply is written for a person to review. Nothing is posted automatically."
          >
            <ShieldCheck className="size-3.5" aria-hidden />
            Human approval required
          </span>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-10 sm:px-6">
        {meta.isPending ? (
          <Spinner />
        ) : (
          // If /api/meta fails, show the app anyway: its own error boxes explain the problem.
          <AccessGate required={meta.data?.access_code_required ?? false}>
            <Outlet />
          </AccessGate>
        )}
      </main>

      <footer className="relative z-10 border-t border-[rgba(20,40,80,0.1)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-4 text-xs text-ink-muted sm:px-6">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="size-3.5" aria-hidden />
            Only public posts from official APIs. Nothing is ever posted automatically.
          </span>
          {meta.data && (
            <>
              <span>Collected posts are deleted after {meta.data.retention_days} days.</span>
              {meta.data.contact_email && (
                <span>
                  Data requests:{' '}
                  <a className="underline" href={`mailto:${meta.data.contact_email}`}>
                    {meta.data.contact_email}
                  </a>
                </span>
              )}
              <span className="ml-auto">v{meta.data.version}</span>
            </>
          )}
        </div>
      </footer>
    </div>
  )
}
