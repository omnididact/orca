// CUSTOM (fork-only, see /CUSTOM.md): OpenBot-style plush avatars. The renderer is a SolidJS
// component, mounted here inside a React span and fed through one signal.
import { useEffect, useRef, useState } from 'react'
import { createSignal } from 'solid-js'
import { createComponent, isServer, render } from '@solidjs/web'
import { PlushBot } from '@norbert_bodziony/bloub/plush'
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

type Shown = {
  shape: ReturnType<typeof plushProfile>['shape']
  color: string
  expression: ReturnType<typeof plushProfile>['expression']
  state: (typeof PLUSH_MOODS)[PlushMood]['state']
  paused: boolean
  fps: number
  eyeScale: number
}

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
  const mounted = useRef<{ push: (next: Shown) => void; dispose: () => void } | null>(null)
  const [hover, setHover] = useState<(typeof HOVER_FACES)[number] | null>(null)

  const profile = plushProfile(seed, color)
  const { phase } = profile
  const face = PLUSH_MOODS[mood]
  const hoverFace = mood === 'idle' ? hover : null
  const still = reducedMotion()
  const shown: Shown = {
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
    const next: Shown = { shape, color: ink, expression, state, paused, fps, eyeScale }
    if (mounted.current) {
      mounted.current.push(next)
      return
    }
    const el = host.current
    // Unit tests resolve Solid's server build, which cannot mount: leave the span empty there.
    if (!el || isServer) {
      return
    }
    const [props, setProps] = createSignal(next)
    const dispose = render(
      () =>
        createComponent(PlushBot, {
          size: 100,
          transition: 'pop',
          autoPause: true,
          ariaLabel: '',
          initialPhase: phase,
          style: 'width:100%;height:100%;display:block;overflow:visible',
          get shape() {
            return props().shape
          },
          get color() {
            return props().color
          },
          get expression() {
            return props().expression
          },
          get state() {
            return props().state
          },
          get paused() {
            return props().paused
          },
          get fps() {
            return props().fps
          },
          get eyeScale() {
            return props().eyeScale
          }
        }),
      el
    )
    mounted.current = { push: setProps, dispose }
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
