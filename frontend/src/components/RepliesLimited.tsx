import { MessageCircleOff } from 'lucide-react'
import { Badge } from './ui'

export const REPLIES_LIMITED_HINT =
  'The author only lets some people reply, for example people they follow. Your reply may not be possible.'

/** Shown on Bluesky posts whose author limited who may reply. A warning only: nothing is blocked. */
export function RepliesLimitedBadge() {
  return (
    <Badge tone="amber" title={REPLIES_LIMITED_HINT}>
      <MessageCircleOff className="size-3" aria-hidden />
      Replies limited by the author
    </Badge>
  )
}
