import { Link } from 'react-router-dom'

export function RelayMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="8.5" cy="20" r="5" fill="var(--teal)" />
      <rect x="12.5" y="15" width="15" height="10" rx="5" fill="var(--coral)" />
      <circle cx="31.5" cy="20" r="5" fill="var(--teal)" />
    </svg>
  )
}

export function Logo({ to = '/', light = false }: { to?: string; light?: boolean }) {
  return (
    <Link to={to} className={`logo${light ? ' logo-light' : ''}`} aria-label="Baton Care home">
      <RelayMark />
      <span className="logo-word">
        Baton<em>Care</em>
      </span>
    </Link>
  )
}
