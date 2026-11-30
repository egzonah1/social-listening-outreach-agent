import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LifeOrbit } from './LifeOrbit'

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: reduce, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('LifeOrbit', () => {
  it('is hidden from screen readers and moves four life events round the planet', () => {
    stubReducedMotion(false)
    const { container } = render(<LifeOrbit />)

    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelectorAll('animateMotion')).toHaveLength(4)
  })

  it('stands still when the system asks for reduced motion', () => {
    stubReducedMotion(true)
    const { container } = render(<LifeOrbit />)

    expect(container.querySelectorAll('animateMotion')).toHaveLength(0)
    expect(container.querySelectorAll('g[transform^="translate"]')).toHaveLength(4)
  })
})
