import type { PokemonSet } from '@pkmn/sim';
import { dex5, getSpriteId } from '../engine/Gen5Data';

export function getSpriteCandidates(options: {
  species: string;
  num: number;
  back: boolean;
  shiny?: boolean;
}): string[] {
  const id = getSpriteId(options.species);
  const { num, back, shiny } = options;

  const list: string[] = [];

  if (back) {
    if (shiny) {
      list.push(`https://play.pokemonshowdown.com/sprites/gen5ani-back-shiny/${id}.gif`);
    }
    list.push(`https://play.pokemonshowdown.com/sprites/gen5ani-back/${id}.gif`);
    if (num > 0) {
      list.push(
        `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/back/${shiny ? 'shiny/' : ''}${num}.gif`
      );
    }
    list.push(`https://play.pokemonshowdown.com/sprites/gen5-back/${id}.png`);
  } else {
    if (shiny) {
      list.push(`https://play.pokemonshowdown.com/sprites/gen5ani-shiny/${id}.gif`);
    }
    list.push(`https://play.pokemonshowdown.com/sprites/gen5ani/${id}.gif`);
    if (num > 0) {
      list.push(
        `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${shiny ? 'shiny/' : ''}${num}.gif`
      );
    }
    list.push(`https://play.pokemonshowdown.com/sprites/gen5/${id}.png`);
  }

  return list;
}

export function getSubstituteSpriteUrl(): string {
  return 'https://play.pokemonshowdown.com/sprites/gen5ani/substitute.gif';
}

export function getIconSpriteUrl(species: string, num: number): string {
  void num;
  const id = getSpriteId(species);
  return `https://play.pokemonshowdown.com/sprites/gen5/${id}.png`;
}

export function getTrainerSpriteUrl(trainerId: string, animated = false): string {
  const safe = trainerId.toLowerCase().replace(/[^a-z0-9-]/g, '');
  return `/sprites/trainers/${safe}.${animated ? 'gif' : 'png'}`;
}

export function getTrainerBackSpriteUrl(trainerId: string, animated = false): string {
  const safe = trainerId.toLowerCase().replace(/[^a-z0-9-]/g, '');
  return `/sprites/trainers-back/${safe}.${animated ? 'gif' : 'png'}`;
}

export function getTrainerVsPortraitUrl(trainerId: string): string {
  const safe = trainerId.toLowerCase().replace(/[^a-z0-9-]/g, '');
  return `/sprites/vs/${safe}.png`;
}

/**
 * Preloads primary animated front/back sprites for both teams so mid-battle switches
 * appear instantaneously without network pop-in.
 */
export function preloadTeamSprites(p1Team: PokemonSet[], p2Team: PokemonSet[]) {
  if (typeof Image === 'undefined') return;
  const preload = (team: PokemonSet[], back: boolean) => {
    for (const mon of team) {
      const sp = dex5.species.get(mon.species || mon.name);
      const urls = getSpriteCandidates({
        species: sp.name,
        num: sp.num,
        back,
        shiny: mon.shiny,
      });
      if (urls[0]) {
        const img = new Image();
        img.src = urls[0];
      }
      // Also preload static mini icon
      const icon = new Image();
      icon.src = getIconSpriteUrl(sp.name, sp.num);
    }
  };
  preload(p1Team, true);
  preload(p2Team, false);
}
