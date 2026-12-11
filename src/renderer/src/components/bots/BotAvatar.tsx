import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { cn } from '@/lib/class-names'
import type { Bot } from '../../../../shared/bot-types'
import { useBotAvatarLook } from './bot-avatar-image'
import type { BotOnHost } from '@/lib/bot-hosts'
import { botFallback } from '../../../../shared/bots/bot-avatar-fallback'
import { parseBotAvatar } from '../../../../shared/bot-avatar'
import type { BotOutfitArt, BotPictureSize } from './bot-mascot-look'
import type { BotOutfitSprite } from './bot-outfit-art'
import { useBotPictureGenerating } from './avatar-generation-requests'
// CUSTOM: plush avatars (see /CUSTOM.md)
import {
  BotPlushAvatar,
  isPlushSrc,
  plushSrc,
  PlushSrcAvatar
} from '@/custom/plush-avatar/PlushAvatar'

/** The bot's picture, else its emoji, else its initial; veiled with a spinner while a new one is being
 *  made for it, from a picker open or closed. */
export function BotAvatar({
  bot,
  size,
  className,
  style
}: {
  bot: Pick<Bot, 'id' | 'name' | 'avatar' | 'avatarColor' | 'avatarOutfit'> & BotOnHost
  /** 'large' for a picture over about 48 px, so an outfit draws its large art. */
  size?: BotPictureSize
  className?: string
  style?: React.CSSProperties
}): React.JSX.Element {
  const look = useBotAvatarLook(bot, size)
  const generating = useBotPictureGenerating(bot)
  // CUSTOM: every bot without an uploaded photo is a plush (see /CUSTOM.md)
  if (parseBotAvatar(bot.avatar)?.kind !== 'upload') {
    return (
      <BotPlushAvatar bot={bot} lively={size === 'large'} className={className} style={style} />
    )
  }
  return (
    <BotAvatarTile
      src={look.src}
      outfit={look.outfit}
      fallback={botFallback(bot)}
      className={className}
      style={style}
      generating={generating}
    />
  )
}

/** A bot on another computer, by the avatar its mail carried: its mascot or emoji, else its initial
 *  (an upload stays on that computer). */
export function CarriedBotAvatar({
  name,
  avatar,
  className
}: {
  name: string
  avatar: string | null
  className?: string
}): React.JSX.Element {
  const parsed = parseBotAvatar(avatar)
  return (
    <BotAvatarTile
      // CUSTOM: plush by name, the mail carries no id
      src={parsed?.kind === 'upload' ? null : plushSrc({ id: name })}
      fallback={botFallback({ name, avatar })}
      className={className}
    />
  )
}

/** The tile itself, for a picture not yet saved to a bot (the New bot dialog); `outfit` draws over it. */
export function BotAvatarTile({
  src,
  fallback,
  outfit,
  className,
  style,
  generating = false
}: {
  src: string | null
  fallback: React.ReactNode
  outfit?: BotOutfitArt | null
  className?: string
  style?: React.CSSProperties
  /** A new picture is being made: a light veil with a spinner, the current face still showing. */
  generating?: boolean
}): React.JSX.Element {
  // CUSTOM: a plush picture, from any caller (see /CUSTOM.md)
  if (isPlushSrc(src)) {
    return <PlushSrcAvatar src={src} className={className} style={style} />
  }
  return (
    <span
      aria-hidden
      style={style}
      className={cn(
        'relative flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted text-xs font-semibold text-foreground',
        src && 'border-0 bg-transparent',
        className
      )}
    >
      {src ? (
        <img src={src} alt="" draggable={false} className="size-full object-cover" />
      ) : (
        fallback
      )}
      {src && outfit ? <OutfitArt art={outfit} /> : null}
      {generating ? <BotPictureGeneratingVeil /> : null}
    </span>
  )
}

/** Over a picture being replaced by one still being made. */
export function BotPictureGeneratingVeil(): React.JSX.Element {
  return (
    <span className="absolute inset-0 flex items-center justify-center rounded-[inherit] bg-black/40 text-white">
      <LoadingSpinner className="size-1/2 max-h-4 max-w-4" />
    </span>
  )
}

/** Draws one sprite slice from an outfit WebP sheet filling its clipped parent box. */
export function OutfitSprite({ sprite }: { sprite: BotOutfitSprite }): React.JSX.Element {
  const [sheetW, sheetH] = sprite.sheetSize
  const [sx, sy, sw, sh] = sprite.rect
  return (
    <img
      src={sprite.sheet}
      alt=""
      // Off the paint path: the mascot draws at once and its outfit joins when decoded.
      decoding="async"
      draggable={false}
      style={{
        width: `${(sheetW / sw) * 100}%`,
        height: `${(sheetH / sh) * 100}%`,
        transform: `translate(${-(sx / sheetW) * 100}%, ${-(sy / sheetH) * 100}%)`
      }}
      className="pointer-events-none block max-w-none"
    />
  )
}

// The art's place on the 128 px tile, as a share of the tile, so it fits any tile size.
export function OutfitArt({ art }: { art: BotOutfitArt }): React.JSX.Element {
  const [x, y, width, height] = art.at.map((v) => `${(v / 128) * 100}%`)
  return (
    <span
      style={{ left: x, top: y, width, height }}
      className="pointer-events-none absolute overflow-hidden"
    >
      <OutfitSprite sprite={art.sprite} />
    </span>
  )
}
