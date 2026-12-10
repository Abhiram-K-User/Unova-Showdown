import { Dex, toID } from '@pkmn/sim';

export const dex5 = Dex.forGen(5);

export const GEN5_MAX_DEX = 649;

export const GEN5_TYPES = [
  'Normal',
  'Fire',
  'Water',
  'Electric',
  'Grass',
  'Ice',
  'Fighting',
  'Poison',
  'Ground',
  'Flying',
  'Psychic',
  'Bug',
  'Rock',
  'Ghost',
  'Dragon',
  'Dark',
  'Steel',
] as const;

export const TYPE_COLORS: Record<string, { bg: string; border: string; text: string; hex: string }> = {
  Normal: { bg: 'bg-stone-500', border: 'border-stone-300', text: 'text-white', hex: '#a8a77a' },
  Fire: { bg: 'bg-orange-600', border: 'border-orange-300', text: 'text-white', hex: '#ee8130' },
  Water: { bg: 'bg-blue-600', border: 'border-blue-300', text: 'text-white', hex: '#6390f0' },
  Electric: { bg: 'bg-amber-400', border: 'border-amber-200', text: 'text-slate-950', hex: '#f7d02c' },
  Grass: { bg: 'bg-emerald-600', border: 'border-emerald-300', text: 'text-white', hex: '#7ac74c' },
  Ice: { bg: 'bg-cyan-400', border: 'border-cyan-200', text: 'text-slate-950', hex: '#96d9d6' },
  Fighting: { bg: 'bg-red-700', border: 'border-red-400', text: 'text-white', hex: '#c22e28' },
  Poison: { bg: 'bg-purple-600', border: 'border-purple-300', text: 'text-white', hex: '#a33ea1' },
  Ground: { bg: 'bg-amber-700', border: 'border-amber-400', text: 'text-white', hex: '#e2bf65' },
  Flying: { bg: 'bg-indigo-400', border: 'border-indigo-200', text: 'text-slate-950', hex: '#a98ff3' },
  Psychic: { bg: 'bg-pink-600', border: 'border-pink-300', text: 'text-white', hex: '#f95587' },
  Bug: { bg: 'bg-lime-600', border: 'border-lime-300', text: 'text-white', hex: '#a6b91a' },
  Rock: { bg: 'bg-yellow-700', border: 'border-yellow-400', text: 'text-white', hex: '#b6a136' },
  Ghost: { bg: 'bg-violet-800', border: 'border-violet-400', text: 'text-white', hex: '#735797' },
  Dragon: { bg: 'bg-indigo-700', border: 'border-indigo-400', text: 'text-white', hex: '#6f35fc' },
  Dark: { bg: 'bg-neutral-800', border: 'border-neutral-500', text: 'text-white', hex: '#705746' },
  Steel: { bg: 'bg-slate-500', border: 'border-slate-300', text: 'text-white', hex: '#b7b7ce' },
};

/**
 * Computes exact Gen 5 type effectiveness multiplier (0, 0.25, 0.5, 1, 2, 4).
 * Uses @pkmn/sim Gen 5 type chart (no Fairy; Steel resists Ghost & Dark).
 */
export function getTypeEffectiveness(moveType: string, defenderTypes: readonly string[]): number {
  let multiplier = 1;
  const normalizedMoveType = dex5.types.get(moveType).name;
  for (const defType of defenderTypes) {
    const typeData = dex5.types.get(defType);
    if (!typeData.exists) continue;
    const code = typeData.damageTaken[normalizedMoveType];
    if (code === 1) multiplier *= 2;
    else if (code === 2) multiplier *= 0.5;
    else if (code === 3) return 0;
  }
  return multiplier;
}

export function getSpriteId(speciesName: string): string {
  const sp = dex5.species.get(speciesName);
  if (sp.exists && sp.spriteid) return sp.spriteid;
  return toID(speciesName);
}

export function getSpeciesInfo(speciesName: string) {
  return dex5.species.get(speciesName);
}

export function getMoveInfo(moveNameOrId: string) {
  return dex5.moves.get(moveNameOrId);
}

export function getBoostMultiplier(stage: number): number {
  const clamped = Math.max(-6, Math.min(6, stage));
  return clamped >= 0 ? (2 + clamped) / 2 : 2 / (2 - clamped);
}

export function getAccuracyMultiplier(stage: number): number {
  const clamped = Math.max(-6, Math.min(6, stage));
  return clamped >= 0 ? (3 + clamped) / 3 : 3 / (3 - clamped);
}
