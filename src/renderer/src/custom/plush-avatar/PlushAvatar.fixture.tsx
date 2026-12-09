import { defineFixture } from '../../component-fixtures/component-fixture'
import { PlushAvatar } from './PlushAvatar'
import { PLUSH_MOOD_IDS as MOODS } from './plush-profile'

const SEEDS = ['ada', 'bolt', 'coral', 'dune', 'echo', 'fern', 'gus']

export const moods = defineFixture({
  width: 720,
  render: () => (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex gap-4">
        {MOODS.map((mood, i) => (
          <div key={mood} className="flex w-20 flex-col items-center gap-2 text-xs">
            <PlushAvatar seed={SEEDS[i] ?? mood} mood={mood} lively className="size-16" />
            {mood}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-4">
        {MOODS.map((mood, i) => (
          <PlushAvatar key={mood} seed={SEEDS[i] ?? mood} mood={mood} className="size-6" />
        ))}
        {SEEDS.map((seed) => (
          <PlushAvatar key={seed} seed={`${seed}2`} className="size-4" />
        ))}
      </div>
    </div>
  )
})
