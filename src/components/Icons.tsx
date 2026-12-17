import type { SVGProps } from 'react'
import type { EntryKind } from '../lib/types'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function Svg({ size = 20, children, ...rest }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  )
}

export function KindIcon({ kind, size = 20 }: { kind: EntryKind; size?: number }) {
  switch (kind) {
    case 'med':
      return (
        <Svg size={size}>
          <path d="M10.5 3.5 3.5 10.5a5 5 0 0 0 7 7l7-7a5 5 0 0 0-7-7Z" />
          <path d="m8.5 8.5 7 7" />
        </Svg>
      )
    case 'meal':
      return (
        <Svg size={size}>
          <path d="M4 12h16a8 8 0 0 1-16 0Z" />
          <path d="M9 8c0-1 .5-1.5 1-2M13 8c0-1 .5-1.5 1-2" />
        </Svg>
      )
    case 'symptom':
      return (
        <Svg size={size}>
          <path d="M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0Z" />
          <path d="M12 9v7" />
        </Svg>
      )
    case 'instruction':
      return (
        <Svg size={size}>
          <rect x="5" y="4" width="14" height="17" rx="2.5" />
          <path d="M9 4.5h6V7H9z" />
          <path d="m9 13 2 2 4-4" />
        </Svg>
      )
    case 'question':
      return (
        <Svg size={size}>
          <path d="M4 5.5h16v11H9l-5 4v-15Z" />
          <path d="M10 9.5a2 2 0 1 1 3 1.7c-.6.4-1 .8-1 1.6" />
          <circle cx="12" cy="15" r=".6" fill="currentColor" />
        </Svg>
      )
    default:
      return (
        <Svg size={size}>
          <path d="M6 3.5h9l4 4v13H6z" />
          <path d="M15 3.5v4h4M9 12h7M9 15.5h5" />
        </Svg>
      )
  }
}

export const CopyIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="8" y="8" width="11" height="12" rx="2" />
    <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2" />
  </Svg>
)

export const PrintIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 8V4h10v4M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" />
    <rect x="7" y="14" width="10" height="7" rx="1" />
  </Svg>
)

export const ShareIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="18" cy="5" r="2.5" />
    <circle cx="6" cy="12" r="2.5" />
    <circle cx="18" cy="19" r="2.5" />
    <path d="m8.2 10.8 7.6-4.5M8.2 13.2l7.6 4.5" />
  </Svg>
)

export const PlusIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
)

export const ArrowLeftIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Svg>
)

export const CheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m5 12.5 4.5 4.5L19 7" />
  </Svg>
)

export const XIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
)

export const TrashIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </Svg>
)

export const LogOutIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9" />
  </Svg>
)

export const UsersIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 20a6 6 0 0 1 12 0M16 5.5a3 3 0 0 1 0 5.8M17 20a5.5 5.5 0 0 0-2-4.3" />
  </Svg>
)

export const ClockIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Svg>
)

export const WifiOffIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 4l18 16M5 12.5a10 10 0 0 1 4-2.3M9.5 16.5a5 5 0 0 1 5 0M12 20h.01M2.5 9a15 15 0 0 1 4.4-2.5M13.2 7.3A15 15 0 0 1 21.5 9" />
  </Svg>
)
