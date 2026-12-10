import { memo, useMemo, useState } from 'react';
import { getSpriteCandidates, getSubstituteSpriteUrl } from '../graphics/SpriteResolver';
import type { SpriteAnimState } from '../store/useBattleStore';

interface PokemonSpriteProps {
  species: string;
  num: number;
  back?: boolean;
  shiny?: boolean;
  substitute?: boolean;
  animState?: SpriteAnimState;
  sizeClass?: string;
  rimColor?: string;
  alt?: string;
}

function SpriteImage({
  candidates,
  sizeClass,
  rimColor,
  alt,
}: {
  candidates: string[];
  sizeClass: string;
  rimColor?: string;
  alt: string;
}) {
  const [idx, setIdx] = useState(0);
  const src = candidates[Math.min(idx, candidates.length - 1)];

  return (
    <img
      src={src}
      alt={alt}
      decoding="async"
      draggable={false}
      onError={() => {
        if (idx < candidates.length - 1) setIdx((prev) => prev + 1);
      }}
      style={
        rimColor
          ? { filter: `drop-shadow(0 0 2px ${rimColor}) drop-shadow(0 5px 6px rgba(0, 0, 0, 0.55))` }
          : undefined
      }
      className={`pixelated object-contain ${sizeClass}`}
    />
  );
}

export const PokemonSprite = memo(function PokemonSprite({
  species,
  num,
  back = false,
  shiny = false,
  substitute = false,
  animState = 'idle',
  sizeClass = 'h-32 w-32 sm:h-40 sm:w-40',
  rimColor,
  alt,
}: PokemonSpriteProps) {
  const candidates = useMemo(
    () => (substitute ? [getSubstituteSpriteUrl()] : getSpriteCandidates({ species, num, back, shiny })),
    [species, num, back, shiny, substitute]
  );

  let animClass = '';
  if (animState === 'hit') animClass = 'animate-hit';
  else if (animState === 'lunge') animClass = back ? 'animate-lunge-player' : 'animate-lunge-opponent';
  else if (animState === 'faint') animClass = 'animate-faint';
  else if (animState === 'sendout') animClass = 'animate-send-out';

  return (
    <div className={`relative flex items-end justify-center select-none ${animClass}`}>
      <SpriteImage
        key={candidates[0]}
        candidates={candidates}
        sizeClass={sizeClass}
        rimColor={rimColor}
        alt={alt || species}
      />
    </div>
  );
});
