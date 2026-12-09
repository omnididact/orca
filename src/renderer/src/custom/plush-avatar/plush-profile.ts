// CUSTOM (fork-only, see /CUSTOM.md): which plush a bot is, and the face each Orca status wears.
// The mood table mirrors OpenBot's AgentAvatar (nightly-labs/openbot); see ./NOTICE.md.
import type { ExpressionId } from '@norbert_bodziony/bloub'
import type { PlushShapeId, PlushState } from '@norbert_bodziony/bloub/plush'
import type { WorktreeStatus } from '../../../../shared/worktree/row-display/worktree-status-rollup'

export type PlushMood =
  | 'idle'
  | 'working'
  | 'connecting'
  | 'waiting'
  | 'failed'
  | 'responded'
  | 'asleep'

export type PlushFace = { state: PlushState; expression: ExpressionId | null; busy: boolean }

export const PLUSH_MOOD_IDS = [
  'idle',
  'working',
  'connecting',
  'waiting',
  'failed',
  'responded',
  'asleep'
] as const satisfies readonly PlushMood[]

export const PLUSH_MOODS: Readonly<Record<PlushMood, PlushFace>> = {
  idle: { state: 'idle', expression: null, busy: false },
  working: { state: 'thinking', expression: 'attentif', busy: true },
  connecting: { state: 'thinking', expression: 'attentif', busy: true },
  waiting: { state: 'notify', expression: 'curieux', busy: false },
  failed: { state: 'failed', expression: null, busy: false },
  responded: { state: 'idle', expression: 'heureux', busy: false },
  asleep: { state: 'asleep', expression: null, busy: false }
}

export const HOVER_FACES: readonly Pick<PlushFace, 'state' | 'expression'>[] = [
  { state: 'wink', expression: null },
  { state: 'idle', expression: 'surpris' },
  { state: 'idle', expression: 'excite' },
  { state: 'idle', expression: 'attentif' },
  { state: 'idle', expression: 'curieux' }
]

const STATUS_MOODS: Readonly<Record<WorktreeStatus, PlushMood>> = {
  working: 'working',
  monitoring: 'connecting',
  permission: 'waiting',
  unconfirmed: 'waiting',
  failed: 'failed',
  interrupted: 'failed',
  done: 'responded',
  active: 'idle',
  inactive: 'idle'
}

export function plushMoodForStatus(status: WorktreeStatus | null, asleep: boolean): PlushMood {
  if (asleep && (status === null || STATUS_MOODS[status] === 'idle')) {
    return 'asleep'
  }
  return status === null ? 'idle' : STATUS_MOODS[status]
}

// 'goutte' is left out as OpenBot does: its eyes sit badly at avatar sizes.
const SHAPES: readonly [PlushShapeId, ...PlushShapeId[]] = [
  'cercle',
  'galet',
  'squircle',
  'capsule',
  'triangle',
  'hexagone',
  'nuage',
  'carre',
  'losange',
  'pentagone',
  'fantome',
  'meduse',
  'poulpe'
]
const COLORS = ['rouge', 'orange', 'ambre', 'vert', 'turquoise', 'bleu', 'violet', 'rose'] as const
const RESTING: readonly [ExpressionId, ...ExpressionId[]] = [
  'neutre',
  'attentif',
  'heureux',
  'curieux',
  'fier',
  'timide'
]

function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  }
  return h >>> 0
}

function pick<T>(items: readonly [T, ...T[]], seed: string): T {
  return items[hash(seed) % items.length] ?? items[0]
}

export type PlushProfile = {
  shape: PlushShapeId
  color: string
  expression: ExpressionId
  /** Seconds into the blink cycle, so a list of bots does not blink in step. */
  phase: number
}

/** Stable per seed; the bot's own colour, when it has one, tints the felt. */
export function plushProfile(seed: string, color?: string | null): PlushProfile {
  return {
    shape: pick(SHAPES, `${seed}:shape`),
    color: color || pick(COLORS, `${seed}:color`),
    expression: pick(RESTING, `${seed}:expression`),
    phase: (hash(seed) / 0x100000000) * 1.4
  }
}
