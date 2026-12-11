// CUSTOM (fork-only, see /CUSTOM.md): OpenBot-style plush avatars. The renderer is a SolidJS
// component, mounted here inside a React span and fed through one signal.
import { useEffect, useRef, useState } from 'react'
import { mountPlush, type MountedPlush, type PlushShown } from './plush-mount'
import { cn } from '@/lib/class-names'
import { useWorktreeActivityStatus } from '@/components/sidebar/workspace-card/activity/use-worktree-activity-status'
import { folderWorkspaceKey } from '../../../../shared/workspace/identity/workspace-scope'
import {
  HOVER_FACES,
  PLUSH_MOODS,
  plushMoodForStatus,
  plushProfile,
  type PlushMood
} from './plush-profile'

const HOVER_GROUP =
  "[data-avatar-hover], button, a, [role='button'], [role='link'], [role='menuitem'], [role='option']"

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

export function PlushAvatar({
  seed,
  color,
  mood = 'idle',
  lively = false,
  className,
  style
}: {
  seed: string
  color?: string | null
  mood?: PlushMood
  /** Blink and look around at rest too (big pictures); small ones move only when busy or hovered. */
  lively?: boolean
  className?: string
  style?: React.CSSProperties
}): React.JSX.Element {
  const host = useRef<HTMLSpanElement>(null)
  const mounted = useRef<MountedPlush | null>(null)
  const [hover, setHover] = useState<(typeof HOVER_FACES)[number] | null>(null)

  const profile = plushProfile(seed, color)
  const { phase } = profile
  const face = PLUSH_MOODS[mood]
  const hoverFace = mood === 'idle' ? hover : null
  const still = reducedMotion()
  const shown: PlushShown = {
    shape: profile.shape,
    color: profile.color,
    expression: face.expression ?? hoverFace?.expression ?? profile.expression,
    state: hoverFace?.state ?? face.state,
    paused: still || !(face.busy || lively || hover !== null),
    fps: hover ? 80 : 30,
    // Small pictures read better with a bigger face (bloub's own advice: about 1.3 at 24 to 40 px).
    eyeScale: lively ? 1 : 1.3
  }
  const { shape, color: ink, expression, state, paused, fps, eyeScale } = shown
  useEffect(() => {
    const next: PlushShown = { shape, color: ink, expression, state, paused, fps, eyeScale }
    if (mounted.current) {
      mounted.current.push(next)
      return
    }
    if (host.current) {
      mounted.current = mountPlush(host.current, next, phase)
    }
  }, [shape, ink, expression, state, paused, fps, eyeScale, phase])

  useEffect(() => {
    const el = host.current
    // The row or button the picture sits in reacts as a whole, as in OpenBot.
    const target = el?.closest<HTMLElement>(HOVER_GROUP) ?? el
    const enter = (): void =>
      setHover((prev) => {
        const pool = HOVER_FACES.filter((f) => f !== prev)
        return pool[Math.floor(Math.random() * pool.length)] ?? null
      })
    const leave = (): void => setHover(null)
    target?.addEventListener('pointerenter', enter)
    target?.addEventListener('pointerleave', leave)
    return () => {
      target?.removeEventListener('pointerenter', enter)
      target?.removeEventListener('pointerleave', leave)
      mounted.current?.dispose()
      mounted.current = null
    }
  }, [])

  return (
    <span
      ref={host}
      aria-hidden
      data-plush-avatar={mood}
      style={style}
      className={cn('relative block size-6 shrink-0', className)}
    />
  )
}

type PlushBotLike = {
  id: string
  avatarColor?: string | null
  folderWorkspaceId?: string
  paused?: boolean
}

const PLUSH_SRC = 'plush:'

/** A plush as a picture `src`, so it travels wherever upstream passes a bot's picture around.
 *  HOOK: made in bot-avatar-image.ts (every bot) and where upstream draws a bare mascot. */
export function plushSrc(bot: PlushBotLike): string {
  return PLUSH_SRC + JSON.stringify([bot.id, bot.avatarColor, bot.folderWorkspaceId, bot.paused])
}

export function isPlushSrc(src: string | null): src is string {
  return src?.startsWith(PLUSH_SRC) ?? false
}

/** HOOK: rendered by BotAvatarTile for a `plushSrc`. */
export function PlushSrcAvatar({
  src,
  className,
  style
}: {
  src: string
  className?: string
  style?: React.CSSProperties
}): React.JSX.Element {
  const [id, avatarColor, folderWorkspaceId, paused] = JSON.parse(src.slice(PLUSH_SRC.length))
  return (
    <BotPlushAvatar
      bot={{ id, avatarColor, folderWorkspaceId, paused }}
      className={className}
      style={style}
    />
  )
}

/** A bot's plush, wearing its Home's status. HOOK: rendered by components/bots/BotAvatar.tsx. */
export function BotPlushAvatar({
  bot,
  lively,
  className,
  style
}: {
  bot: PlushBotLike
  lively?: boolean
  className?: string
  style?: React.CSSProperties
}): React.JSX.Element {
  // Callers that pass a trimmed bot (no home) get the resting face.
  const home = bot.folderWorkspaceId ? folderWorkspaceKey(bot.folderWorkspaceId) : ''
  const status = useWorktreeActivityStatus(home)
  const mood = plushMoodForStatus(home ? status : null, bot.paused === true)
  return (
    <PlushAvatar
      key={bot.id}
      seed={bot.id}
      color={bot.avatarColor}
      mood={mood}
      lively={lively}
      className={className}
      style={style}
    />
  )
}
