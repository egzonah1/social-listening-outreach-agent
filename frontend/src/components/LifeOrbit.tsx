import { useEffect, useId, useState, type ReactNode } from 'react'

// The "Life orbit": a glowing planet (the social web) with four life events
// travelling round it. It is decoration only, so screen readers skip it.

const ORBIT_PATH = 'M30 220a190 62 -14 1 0 380 0a190 62 -14 1 0 -380 0'
const LOOP_SECONDS = 24

const ICONS: { color: string; shape: ReactNode }[] = [
  {
    color: '#9feaff', // new home
    shape: (
      <>
        <path d="M3 11 12 3l9 8" />
        <path d="M5 10v10h14V10" />
        <path d="M10 20v-6h4v6" />
      </>
    ),
  },
  {
    color: '#ffd08a', // wedding rings
    shape: (
      <>
        <circle cx="9" cy="14" r="6" />
        <circle cx="15" cy="14" r="6" />
        <path d="M7 5l2-2 2 2" />
      </>
    ),
  },
  {
    color: '#ffb3d1', // new baby
    shape: (
      <>
        <circle cx="12" cy="8" r="5" />
        <path d="M12 13v5" />
        <circle cx="12" cy="20" r="2" />
        <path d="M10 7h.01M14 7h.01" />
      </>
    ),
  },
  {
    color: '#b7f5c9', // new business
    shape: (
      <>
        <rect x="3" y="8" width="18" height="12" rx="2" />
        <path d="M9 8V5h6v3" />
        <path d="M3 13h18" />
      </>
    ),
  },
]

/** Where icon `i` sits when nothing moves: evenly spaced on the tilted orbit. */
function restingPoint(i: number): { x: number; y: number } {
  const angle = (i / ICONS.length) * 2 * Math.PI
  const tilt = (-14 * Math.PI) / 180
  const x = 190 * Math.cos(angle)
  const y = 62 * Math.sin(angle)
  return {
    x: 220 + x * Math.cos(tilt) - y * Math.sin(tilt),
    y: 220 + x * Math.sin(tilt) + y * Math.cos(tilt),
  }
}

function usePrefersReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)'
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches,
  )
  useEffect(() => {
    const media = window.matchMedia?.(query)
    if (!media) return
    const update = () => setReduced(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return reduced
}

export function LifeOrbit({ className }: { className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const still = usePrefersReducedMotion()

  return (
    <svg className={className} viewBox="0 0 440 440" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`planet-${id}`} cx="35%" cy="30%">
          <stop offset="0" stopColor="#e2fbff" />
          <stop offset="0.2" stopColor="#4fd8ff" />
          <stop offset="0.6" stopColor="#1767c9" />
          <stop offset="1" stopColor="#061a3a" />
        </radialGradient>
        <filter id={`blur-${id}`}>
          <feGaussianBlur stdDeviation="16" />
        </filter>
      </defs>
      <circle cx="220" cy="220" r="125" fill="#4fd8ff" opacity="0.35" filter={`url(#blur-${id})`} />
      <path id={`orbit-${id}`} d={ORBIT_PATH} fill="none" />
      <ellipse
        cx="220"
        cy="220"
        rx="190"
        ry="62"
        transform="rotate(-14 220 220)"
        fill="none"
        stroke="rgba(120,220,255,.45)"
        strokeWidth="1.5"
      />
      <circle cx="220" cy="220" r="95" fill={`url(#planet-${id})`} />
      <ellipse
        cx="220"
        cy="220"
        rx="150"
        ry="46"
        transform="rotate(-14 220 220)"
        fill="none"
        stroke="rgba(255,208,138,.45)"
        strokeWidth="1.2"
        strokeDasharray="3 6"
      />
      {ICONS.map(({ color, shape }, i) => {
        const rest = restingPoint(i)
        return (
          <g key={color} color={color} transform={still ? `translate(${rest.x} ${rest.y})` : undefined}>
            <circle r="24" fill="currentColor" opacity="0.14" />
            <circle r="19" fill="rgba(8,20,36,.88)" stroke="currentColor" strokeWidth="1.5" />
            <g
              transform="scale(.85) translate(-12 -12)"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {shape}
            </g>
            {!still && (
              <animateMotion
                dur={`${LOOP_SECONDS}s`}
                repeatCount="indefinite"
                begin={`-${(i * LOOP_SECONDS) / ICONS.length}s`}
              >
                <mpath href={`#orbit-${id}`} />
              </animateMotion>
            )}
          </g>
        )
      })}
    </svg>
  )
}
