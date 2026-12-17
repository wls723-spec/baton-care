import { useState } from 'react'
import { Modal } from './Modal'
import { CopyIcon, ShareIcon } from './Icons'
import { copyText } from '../lib/clipboard'
import type { CircleRow } from '../lib/types'

interface InviteModalProps {
  open: boolean
  onClose: () => void
  circle: CircleRow
  onToast: (message: string, tone?: 'ok' | 'error') => void
}

export function InviteModal({ open, onClose, circle, onToast }: InviteModalProps) {
  const [copied, setCopied] = useState(false)
  const code = circle.invite_code.toUpperCase()

  const inviteText = `Join our care circle for ${circle.patient_name} on Baton Care. Sign up at ${window.location.origin}/signup, then tap “Join with a code” and enter ${code}.`

  async function handleCopy() {
    const ok = await copyText(code)
    setCopied(ok)
    onToast(ok ? 'Invite code copied.' : 'Could not copy the code. Read it aloud instead.', ok ? 'ok' : 'error')
    if (ok) window.setTimeout(() => setCopied(false), 1800)
  }

  async function handleShare() {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Baton Care invite', text: inviteText })
        return
      } catch {
        /* user cancelled or share unavailable — fall back to copying */
      }
    }
    const ok = await copyText(inviteText)
    onToast(ok ? 'Invite message copied — send it to your family.' : 'Could not share automatically.', ok ? 'ok' : 'error')
  }

  return (
    <Modal open={open} onClose={onClose} title="Invite your care team" eyebrow={`For ${circle.patient_name}'s circle`}>
      <div className="invite-body">
        <p className="invite-lead">
          Share this six-character code with the people taking shifts. They sign up, tap <strong>Join with a code</strong>,
          and they'll see the same timeline.
        </p>
        <div className="invite-code" aria-label={`Invite code ${code.split('').join(' ')}`}>
          {code.split('').map((ch, i) => (
            <span key={`${ch}-${i}`}>{ch}</span>
          ))}
        </div>
        <div className="invite-actions">
          <button type="button" className="btn btn-primary" onClick={handleCopy}>
            <CopyIcon size={16} /> {copied ? 'Copied!' : 'Copy code'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleShare}>
            <ShareIcon size={16} /> Share invite
          </button>
        </div>
        <p className="invite-note">
          Only people with this code (and an account) can join. You can share it in person without posting it in a group chat.
        </p>
      </div>
    </Modal>
  )
}
