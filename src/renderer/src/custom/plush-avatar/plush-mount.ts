// CUSTOM (fork-only, see /CUSTOM.md): the SolidJS side of the plush avatar, kept out of the React
// component file so React Compiler never sees Solid's getter props.
import { createSignal } from 'solid-js'
import { createComponent, isServer, render } from '@solidjs/web'
import { PlushBot } from '@norbert_bodziony/bloub/plush'
import type { PLUSH_MOODS, PlushMood, PlushProfile } from './plush-profile'

export type PlushShown = {
  shape: PlushProfile['shape']
  color: string
  expression: PlushProfile['expression']
  state: (typeof PLUSH_MOODS)[PlushMood]['state']
  paused: boolean
  fps: number
  eyeScale: number
}

export type MountedPlush = { push: (next: PlushShown) => void; dispose: () => void }

/** Null where Solid cannot mount (unit tests resolve its server build). */
export function mountPlush(el: HTMLElement, first: PlushShown, phase: number): MountedPlush | null {
  if (isServer) {
    return null
  }
  const [props, setProps] = createSignal(first)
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
  return { push: setProps, dispose }
}
