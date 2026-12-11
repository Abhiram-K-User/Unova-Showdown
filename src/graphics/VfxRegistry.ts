import type { VfxCelKind, VfxColorRamp } from './VfxCelAtlas';

export type VfxArchetype = 'projectile' | 'beam' | 'contact' | 'area' | 'status';

export type VfxParticleShape =
  | 'ember'
  | 'droplet'
  | 'bolt'
  | 'shard'
  | 'leaf'
  | 'ring'
  | 'wisp'
  | 'ribbon'
  | 'star'
  | 'bubble'
  | 'debris'
  | 'rock'
  | 'glint'
  | 'pulse'
  | 'slash'
  | 'gust'
  | 'spark';

export type VfxAftermathKind = 'smoke' | 'frost' | 'static' | 'mist' | 'dust' | 'spores' | 'none';

export interface TypeVfxPalette extends VfxColorRamp {
  highlight: string;
  shape: VfxParticleShape;
  celKind: VfxCelKind;
}

export interface MoveVfxSpec {
  moveId: string;
  archetype: VfxArchetype;
  variant:
    | 'orb'
    | 'stream'
    | 'bolt'
    | 'thunderstrike'
    | 'beam'
    | 'lunge'
    | 'barrage'
    | 'slash'
    | 'xslash'
    | 'quake'
    | 'wave'
    | 'radial'
    | 'aura'
    | 'blades'
    | 'heal'
    | 'ribbon'
    | 'blizzard'
    | 'cyclone'
    | 'boulders'
    | 'rings'
    | 'wisps'
    | 'bubbles'
    | 'metallic'
    | 'sonic'
    | 'drain';
  palette: TypeVfxPalette;
  aftermath: VfxAftermathKind;
  durationMs: number;
  hitStopMs: number;
  shakeIntensity: number;
  particleCount: number;
}

export const TYPE_VFX_PALETTE: Record<string, TypeVfxPalette> = {
  Fire: {
    core: '#FFFBEB',
    highlight: '#FFFBEB',
    primary: '#FDE047',
    secondary: '#F97316',
    deep: '#9A3412',
    shape: 'ember',
    celKind: 'flame',
  },
  Water: {
    core: '#F0F9FF',
    highlight: '#F0F9FF',
    primary: '#38BDF8',
    secondary: '#2563EB',
    deep: '#1E3A8A',
    shape: 'droplet',
    celKind: 'droplet',
  },
  Electric: {
    core: '#FEFCE8',
    highlight: '#FEFCE8',
    primary: '#FACC15',
    secondary: '#EAB308',
    deep: '#854D0E',
    shape: 'bolt',
    celKind: 'starburst',
  },
  Ice: {
    core: '#FFFFFF',
    highlight: '#FFFFFF',
    primary: '#A5F3FC',
    secondary: '#06B6D4',
    deep: '#155E75',
    shape: 'shard',
    celKind: 'iceCrystal',
  },
  Grass: {
    core: '#F0FDF4',
    highlight: '#F0FDF4',
    primary: '#4ADE80',
    secondary: '#16A34A',
    deep: '#14532D',
    shape: 'leaf',
    celKind: 'leaf',
  },
  Psychic: {
    core: '#FDF2F8',
    highlight: '#FDF2F8',
    primary: '#F472B6',
    secondary: '#A855F7',
    deep: '#581C87',
    shape: 'ring',
    celKind: 'crossGlint',
  },
  Ghost: {
    core: '#FAF5FF',
    highlight: '#FAF5FF',
    primary: '#C084FC',
    secondary: '#7E22CE',
    deep: '#2E1065',
    shape: 'wisp',
    celKind: 'wisp',
  },
  Dragon: {
    core: '#EEF2FF',
    highlight: '#EEF2FF',
    primary: '#818CF8',
    secondary: '#EC4899',
    deep: '#3730A3',
    shape: 'ribbon',
    celKind: 'flame',
  },
  Fighting: {
    core: '#FEF2F2',
    highlight: '#FEF2F2',
    primary: '#EF4444',
    secondary: '#B91C1C',
    deep: '#7F1D1D',
    shape: 'star',
    celKind: 'starburst',
  },
  Poison: {
    core: '#FAF5FF',
    highlight: '#FAF5FF',
    primary: '#C084FC',
    secondary: '#9333EA',
    deep: '#3B0764',
    shape: 'bubble',
    celKind: 'bubble',
  },
  Ground: {
    core: '#FEF3C7',
    highlight: '#FEF3C7',
    primary: '#F59E0B',
    secondary: '#B45309',
    deep: '#451A03',
    shape: 'debris',
    celKind: 'rock',
  },
  Rock: {
    core: '#F5F5F4',
    highlight: '#F5F5F4',
    primary: '#D6D3D1',
    secondary: '#78716C',
    deep: '#292524',
    shape: 'rock',
    celKind: 'rock',
  },
  Steel: {
    core: '#FFFFFF',
    highlight: '#FFFFFF',
    primary: '#E2E8F0',
    secondary: '#64748B',
    deep: '#1E293B',
    shape: 'glint',
    celKind: 'crossGlint',
  },
  Bug: {
    core: '#F7FEE7',
    highlight: '#F7FEE7',
    primary: '#A3E635',
    secondary: '#4D7C0F',
    deep: '#1A2E05',
    shape: 'pulse',
    celKind: 'crossGlint',
  },
  Dark: {
    core: '#E2E8F0',
    highlight: '#E2E8F0',
    primary: '#94A3B8',
    secondary: '#334155',
    deep: '#090D16',
    shape: 'slash',
    celKind: 'crossGlint',
  },
  Flying: {
    core: '#F0F9FF',
    highlight: '#F0F9FF',
    primary: '#7DD3FC',
    secondary: '#0284C7',
    deep: '#0C4A6E',
    shape: 'gust',
    celKind: 'crossGlint',
  },
  Normal: {
    core: '#FFFFFF',
    highlight: '#FFFFFF',
    primary: '#E2E8F0',
    secondary: '#94A3B8',
    deep: '#475569',
    shape: 'spark',
    celKind: 'starburst',
  },
};

const TYPE_AFTERMATH: Record<string, VfxAftermathKind> = {
  Fire: 'smoke',
  Water: 'mist',
  Electric: 'static',
  Ice: 'frost',
  Grass: 'spores',
  Poison: 'spores',
  Ground: 'dust',
  Rock: 'dust',
  Dragon: 'smoke',
  Ghost: 'mist',
};

interface MoveOverride {
  archetype: VfxArchetype;
  variant: MoveVfxSpec['variant'];
  aftermath?: VfxAftermathKind;
  durationMs?: number;
  hitStopMs?: number;
  shakeIntensity?: number;
  particleCount?: number;
}

const MOVE_VFX_OVERRIDES: Record<string, MoveOverride> = {
  // Phase 1 flagship 6 test moves (strict variant compatibility preserved)
  thunderbolt: { archetype: 'projectile', variant: 'bolt', aftermath: 'static', durationMs: 520, hitStopMs: 70, shakeIntensity: 3, particleCount: 30 },
  flamethrower: { archetype: 'projectile', variant: 'stream', aftermath: 'smoke', durationMs: 560, hitStopMs: 60, shakeIntensity: 2, particleCount: 36 },
  earthquake: { archetype: 'area', variant: 'quake', aftermath: 'dust', durationMs: 660, hitStopMs: 85, shakeIntensity: 7, particleCount: 40 },
  closecombat: { archetype: 'contact', variant: 'barrage', aftermath: 'dust', durationMs: 560, hitStopMs: 80, shakeIntensity: 5, particleCount: 34 },
  swordsdance: { archetype: 'status', variant: 'blades', aftermath: 'none', durationMs: 540, hitStopMs: 0, shakeIntensity: 0, particleCount: 22 },
  surf: { archetype: 'area', variant: 'wave', aftermath: 'mist', durationMs: 600, hitStopMs: 70, shakeIntensity: 4, particleCount: 38 },

  // Electric
  thunder: { archetype: 'projectile', variant: 'thunderstrike', aftermath: 'static', durationMs: 580, hitStopMs: 85, shakeIntensity: 6, particleCount: 38 },
  boltstrike: { archetype: 'projectile', variant: 'thunderstrike', aftermath: 'static', durationMs: 580, hitStopMs: 85, shakeIntensity: 6, particleCount: 38 },
  fusionbolt: { archetype: 'projectile', variant: 'bolt', aftermath: 'static', durationMs: 520, hitStopMs: 75, shakeIntensity: 5, particleCount: 32 },
  voltswitch: { archetype: 'projectile', variant: 'bolt', aftermath: 'static', durationMs: 440, hitStopMs: 55, shakeIntensity: 2, particleCount: 26 },
  wildcharge: { archetype: 'contact', variant: 'lunge', aftermath: 'static', durationMs: 490, hitStopMs: 70, shakeIntensity: 4, particleCount: 28 },
  discharge: { archetype: 'area', variant: 'radial', aftermath: 'static', durationMs: 560, hitStopMs: 70, shakeIntensity: 4, particleCount: 36 },

  // Fire
  blueflare: { archetype: 'projectile', variant: 'stream', aftermath: 'smoke', durationMs: 600, hitStopMs: 85, shakeIntensity: 6, particleCount: 42 },
  fusionflare: { archetype: 'projectile', variant: 'orb', aftermath: 'smoke', durationMs: 540, hitStopMs: 75, shakeIntensity: 5, particleCount: 34 },
  fireblast: { archetype: 'projectile', variant: 'stream', aftermath: 'smoke', durationMs: 580, hitStopMs: 75, shakeIntensity: 5, particleCount: 38 },
  overheat: { archetype: 'area', variant: 'radial', aftermath: 'smoke', durationMs: 600, hitStopMs: 80, shakeIntensity: 5, particleCount: 40 },
  eruption: { archetype: 'area', variant: 'quake', aftermath: 'smoke', durationMs: 620, hitStopMs: 85, shakeIntensity: 6, particleCount: 42 },
  flareblitz: { archetype: 'contact', variant: 'lunge', aftermath: 'smoke', durationMs: 520, hitStopMs: 75, shakeIntensity: 5, particleCount: 34 },
  vcreate: { archetype: 'contact', variant: 'barrage', aftermath: 'smoke', durationMs: 600, hitStopMs: 90, shakeIntensity: 7, particleCount: 40 },
  heatwave: { archetype: 'area', variant: 'radial', aftermath: 'smoke', durationMs: 560, hitStopMs: 65, shakeIntensity: 3, particleCount: 34 },

  // Water
  hydropump: { archetype: 'beam', variant: 'beam', aftermath: 'mist', durationMs: 560, hitStopMs: 75, shakeIntensity: 5, particleCount: 36 },
  scald: { archetype: 'projectile', variant: 'stream', aftermath: 'mist', durationMs: 500, hitStopMs: 60, shakeIntensity: 2, particleCount: 30 },
  waterfall: { archetype: 'contact', variant: 'lunge', aftermath: 'mist', durationMs: 470, hitStopMs: 65, shakeIntensity: 3, particleCount: 28 },

  // Ice
  icebeam: { archetype: 'beam', variant: 'beam', aftermath: 'frost', durationMs: 540, hitStopMs: 65, shakeIntensity: 3, particleCount: 32 },
  blizzard: { archetype: 'area', variant: 'blizzard', aftermath: 'frost', durationMs: 620, hitStopMs: 70, shakeIntensity: 5, particleCount: 40 },
  iciclecrash: { archetype: 'projectile', variant: 'blizzard', aftermath: 'frost', durationMs: 500, hitStopMs: 65, shakeIntensity: 3, particleCount: 30 },
  icepunch: { archetype: 'contact', variant: 'lunge', aftermath: 'frost', durationMs: 450, hitStopMs: 65, shakeIntensity: 3, particleCount: 26 },

  // Grass
  leafstorm: { archetype: 'area', variant: 'cyclone', aftermath: 'spores', durationMs: 600, hitStopMs: 70, shakeIntensity: 5, particleCount: 38 },
  energyball: { archetype: 'projectile', variant: 'orb', aftermath: 'spores', durationMs: 480, hitStopMs: 60, shakeIntensity: 2, particleCount: 26 },
  gigadrain: { archetype: 'projectile', variant: 'drain', aftermath: 'spores', durationMs: 520, hitStopMs: 50, shakeIntensity: 2, particleCount: 28 },
  powerwhip: { archetype: 'contact', variant: 'slash', aftermath: 'spores', durationMs: 480, hitStopMs: 70, shakeIntensity: 4, particleCount: 28 },
  seedbomb: { archetype: 'projectile', variant: 'boulders', aftermath: 'spores', durationMs: 480, hitStopMs: 60, shakeIntensity: 3, particleCount: 26 },

  // Dragon
  dracometeor: { archetype: 'projectile', variant: 'ribbon', aftermath: 'smoke', durationMs: 640, hitStopMs: 85, shakeIntensity: 6, particleCount: 42 },
  outrage: { archetype: 'contact', variant: 'barrage', aftermath: 'smoke', durationMs: 560, hitStopMs: 75, shakeIntensity: 5, particleCount: 34 },
  dragonpulse: { archetype: 'projectile', variant: 'ribbon', aftermath: 'none', durationMs: 520, hitStopMs: 65, shakeIntensity: 3, particleCount: 30 },
  dragondance: { archetype: 'status', variant: 'aura', aftermath: 'none', durationMs: 520, hitStopMs: 0, shakeIntensity: 0, particleCount: 22 },

  // Fighting
  superpower: { archetype: 'contact', variant: 'barrage', aftermath: 'dust', durationMs: 540, hitStopMs: 80, shakeIntensity: 5, particleCount: 32 },
  focusblast: { archetype: 'projectile', variant: 'orb', aftermath: 'dust', durationMs: 560, hitStopMs: 75, shakeIntensity: 5, particleCount: 34 },
  aurasphere: { archetype: 'projectile', variant: 'orb', aftermath: 'none', durationMs: 480, hitStopMs: 65, shakeIntensity: 2, particleCount: 28 },
  secretsword: { archetype: 'contact', variant: 'xslash', aftermath: 'none', durationMs: 520, hitStopMs: 75, shakeIntensity: 4, particleCount: 30 },

  // Psychic / Ghost / Dark
  psychic: { archetype: 'projectile', variant: 'rings', aftermath: 'none', durationMs: 520, hitStopMs: 65, shakeIntensity: 3, particleCount: 28 },
  psyshock: { archetype: 'projectile', variant: 'rings', aftermath: 'none', durationMs: 480, hitStopMs: 65, shakeIntensity: 3, particleCount: 28 },
  psystrike: { archetype: 'projectile', variant: 'rings', aftermath: 'none', durationMs: 560, hitStopMs: 80, shakeIntensity: 5, particleCount: 34 },
  calmmind: { archetype: 'status', variant: 'aura', aftermath: 'none', durationMs: 500, hitStopMs: 0, shakeIntensity: 0, particleCount: 20 },
  trick: { archetype: 'status', variant: 'aura', aftermath: 'none', durationMs: 460, hitStopMs: 0, shakeIntensity: 0, particleCount: 18 },
  shadowball: { archetype: 'projectile', variant: 'wisps', aftermath: 'mist', durationMs: 490, hitStopMs: 65, shakeIntensity: 3, particleCount: 28 },
  shadowclaw: { archetype: 'contact', variant: 'slash', aftermath: 'mist', durationMs: 460, hitStopMs: 65, shakeIntensity: 3, particleCount: 26 },
  darkpulse: { archetype: 'projectile', variant: 'rings', aftermath: 'mist', durationMs: 500, hitStopMs: 65, shakeIntensity: 3, particleCount: 28 },
  crunch: { archetype: 'contact', variant: 'slash', aftermath: 'dust', durationMs: 460, hitStopMs: 65, shakeIntensity: 3, particleCount: 26 },
  nightslash: { archetype: 'contact', variant: 'xslash', aftermath: 'none', durationMs: 460, hitStopMs: 65, shakeIntensity: 3, particleCount: 28 },
  nastyplot: { archetype: 'status', variant: 'aura', aftermath: 'mist', durationMs: 480, hitStopMs: 0, shakeIntensity: 0, particleCount: 20 },

  // Poison / Bug / Rock / Ground / Steel / Flying / Normal
  sludgebomb: { archetype: 'projectile', variant: 'bubbles', aftermath: 'spores', durationMs: 500, hitStopMs: 60, shakeIntensity: 2, particleCount: 30 },
  toxic: { archetype: 'status', variant: 'bubbles', aftermath: 'spores', durationMs: 480, hitStopMs: 0, shakeIntensity: 0, particleCount: 22 },
  bugbuzz: { archetype: 'projectile', variant: 'sonic', aftermath: 'none', durationMs: 500, hitStopMs: 65, shakeIntensity: 3, particleCount: 28 },
  xscissor: { archetype: 'contact', variant: 'xslash', aftermath: 'none', durationMs: 460, hitStopMs: 65, shakeIntensity: 3, particleCount: 28 },
  uturn: { archetype: 'contact', variant: 'lunge', aftermath: 'none', durationMs: 440, hitStopMs: 55, shakeIntensity: 2, particleCount: 22 },
  stoneedge: { archetype: 'projectile', variant: 'boulders', aftermath: 'dust', durationMs: 520, hitStopMs: 75, shakeIntensity: 5, particleCount: 32 },
  rockslide: { archetype: 'area', variant: 'boulders', aftermath: 'dust', durationMs: 560, hitStopMs: 70, shakeIntensity: 4, particleCount: 36 },
  earthpower: { archetype: 'area', variant: 'quake', aftermath: 'dust', durationMs: 560, hitStopMs: 70, shakeIntensity: 5, particleCount: 34 },
  stealthrock: { archetype: 'status', variant: 'boulders', aftermath: 'dust', durationMs: 480, hitStopMs: 0, shakeIntensity: 0, particleCount: 18 },
  spikes: { archetype: 'status', variant: 'blades', aftermath: 'none', durationMs: 460, hitStopMs: 0, shakeIntensity: 0, particleCount: 16 },
  toxicspikes: { archetype: 'status', variant: 'bubbles', aftermath: 'spores', durationMs: 460, hitStopMs: 0, shakeIntensity: 0, particleCount: 16 },
  flashcannon: { archetype: 'beam', variant: 'metallic', aftermath: 'none', durationMs: 520, hitStopMs: 65, shakeIntensity: 3, particleCount: 30 },
  ironhead: { archetype: 'contact', variant: 'metallic', aftermath: 'dust', durationMs: 460, hitStopMs: 65, shakeIntensity: 3, particleCount: 24 },
  bulletpunch: { archetype: 'contact', variant: 'metallic', aftermath: 'none', durationMs: 410, hitStopMs: 55, shakeIntensity: 2, particleCount: 24 },
  hurricane: { archetype: 'area', variant: 'cyclone', aftermath: 'mist', durationMs: 600, hitStopMs: 75, shakeIntensity: 5, particleCount: 38 },
  airslash: { archetype: 'projectile', variant: 'cyclone', aftermath: 'none', durationMs: 480, hitStopMs: 60, shakeIntensity: 2, particleCount: 26 },
  bravebird: { archetype: 'contact', variant: 'lunge', aftermath: 'dust', durationMs: 500, hitStopMs: 75, shakeIntensity: 5, particleCount: 32 },
  hyperbeam: { archetype: 'beam', variant: 'beam', aftermath: 'smoke', durationMs: 600, hitStopMs: 85, shakeIntensity: 6, particleCount: 36 },
  solarbeam: { archetype: 'beam', variant: 'beam', aftermath: 'spores', durationMs: 580, hitStopMs: 75, shakeIntensity: 5, particleCount: 34 },
  recover: { archetype: 'status', variant: 'heal', aftermath: 'none', durationMs: 520, hitStopMs: 0, shakeIntensity: 0, particleCount: 22 },
  roost: { archetype: 'status', variant: 'heal', aftermath: 'none', durationMs: 500, hitStopMs: 0, shakeIntensity: 0, particleCount: 22 },
};

const SLASH_RE = /(slash|claw|cut|blade|sword|scissor|aerialace|crunch|bite)/;
const BEAM_RE = /(beam|cannon|hyper|flare|blast|pulse)/;
const AREA_RE = /(quake|surf|discharge|wave|storm|blizzard|eruption|slide|explosion|muddywater|hurricane)/;
const DRAIN_RE = /(drain|absorb|leech)/;

function getTypeSpecialVariant(moveType: string): MoveVfxSpec['variant'] {
  switch (moveType) {
    case 'Electric':
      return 'bolt';
    case 'Dragon':
      return 'ribbon';
    case 'Psychic':
      return 'rings';
    case 'Ghost':
      return 'wisps';
    case 'Poison':
      return 'bubbles';
    case 'Rock':
      return 'boulders';
    case 'Flying':
      return 'cyclone';
    case 'Bug':
      return 'sonic';
    case 'Steel':
      return 'metallic';
    case 'Ice':
      return 'blizzard';
    default:
      return 'orb';
  }
}

export function resolveMoveVfx(
  moveId = '',
  moveType = 'Normal',
  category: 'Physical' | 'Special' | 'Status' = 'Physical'
): MoveVfxSpec {
  const cleanId = moveId.toLowerCase().replace(/[^a-z0-9]/g, '');
  const palette = TYPE_VFX_PALETTE[moveType] || TYPE_VFX_PALETTE.Normal;
  const defaultAftermath = TYPE_AFTERMATH[moveType] || 'none';
  const override = MOVE_VFX_OVERRIDES[cleanId];

  if (override) {
    return {
      moveId: cleanId,
      archetype: override.archetype,
      variant: override.variant,
      palette,
      aftermath: override.aftermath ?? defaultAftermath,
      durationMs: override.durationMs ?? 500,
      hitStopMs: override.hitStopMs ?? 65,
      shakeIntensity: override.shakeIntensity ?? 2,
      particleCount: override.particleCount ?? 26,
    };
  }

  if (category === 'Status') {
    return {
      moveId: cleanId,
      archetype: 'status',
      variant: moveType === 'Poison' ? 'bubbles' : 'aura',
      palette,
      aftermath: 'none',
      durationMs: 470,
      hitStopMs: 0,
      shakeIntensity: 0,
      particleCount: 20,
    };
  }

  if (DRAIN_RE.test(cleanId)) {
    return {
      moveId: cleanId,
      archetype: 'projectile',
      variant: 'drain',
      palette,
      aftermath: defaultAftermath,
      durationMs: 520,
      hitStopMs: 50,
      shakeIntensity: 2,
      particleCount: 26,
    };
  }

  if (AREA_RE.test(cleanId)) {
    return {
      moveId: cleanId,
      archetype: 'area',
      variant:
        moveType === 'Ground'
          ? 'quake'
          : moveType === 'Rock'
            ? 'boulders'
            : moveType === 'Water'
              ? 'wave'
              : moveType === 'Ice'
                ? 'blizzard'
                : moveType === 'Flying' || moveType === 'Grass'
                  ? 'cyclone'
                  : 'radial',
      palette,
      aftermath: defaultAftermath,
      durationMs: 560,
      hitStopMs: 70,
      shakeIntensity: 4,
      particleCount: 32,
    };
  }

  if (category === 'Physical') {
    return {
      moveId: cleanId,
      archetype: 'contact',
      variant: SLASH_RE.test(cleanId)
        ? 'slash'
        : moveType === 'Steel'
          ? 'metallic'
          : moveType === 'Rock'
            ? 'boulders'
            : 'lunge',
      palette,
      aftermath: defaultAftermath,
      durationMs: 460,
      hitStopMs: 65,
      shakeIntensity: 3,
      particleCount: 26,
    };
  }

  if (BEAM_RE.test(cleanId)) {
    return {
      moveId: cleanId,
      archetype: 'beam',
      variant:
        moveType === 'Steel'
          ? 'metallic'
          : moveType === 'Dragon'
            ? 'ribbon'
            : moveType === 'Psychic' || moveType === 'Dark'
              ? 'rings'
              : 'beam',
      palette,
      aftermath: defaultAftermath,
      durationMs: 520,
      hitStopMs: 65,
      shakeIntensity: 3,
      particleCount: 30,
    };
  }

  return {
    moveId: cleanId,
    archetype: 'projectile',
    variant: getTypeSpecialVariant(moveType),
    palette,
    aftermath: defaultAftermath,
    durationMs: 480,
    hitStopMs: 60,
    shakeIntensity: 2,
    particleCount: 26,
  };
}
