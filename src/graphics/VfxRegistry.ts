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

export interface TypeVfxPalette {
  primary: string;
  secondary: string;
  highlight: string;
  shape: VfxParticleShape;
}

export interface MoveVfxSpec {
  moveId: string;
  archetype: VfxArchetype;
  variant:
    | 'orb'
    | 'stream'
    | 'bolt'
    | 'beam'
    | 'lunge'
    | 'barrage'
    | 'slash'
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
    | 'sonic';
  palette: TypeVfxPalette;
  durationMs: number;
  hitStopMs: number;
  shakeIntensity: number;
  particleCount: number;
}

export const TYPE_VFX_PALETTE: Record<string, TypeVfxPalette> = {
  Fire: { primary: '#F97316', secondary: '#EF4444', highlight: '#FDE047', shape: 'ember' },
  Water: { primary: '#38BDF8', secondary: '#2563EB', highlight: '#E0F2FE', shape: 'droplet' },
  Electric: { primary: '#FACC15', secondary: '#EAB308', highlight: '#FEF9C3', shape: 'bolt' },
  Ice: { primary: '#67E8F9', secondary: '#06B6D4', highlight: '#ECFEFF', shape: 'shard' },
  Grass: { primary: '#4ADE80', secondary: '#16A34A', highlight: '#DCFCE7', shape: 'leaf' },
  Psychic: { primary: '#EC4899', secondary: '#A855F7', highlight: '#FCE7F3', shape: 'ring' },
  Ghost: { primary: '#8B5CF6', secondary: '#4C1D95', highlight: '#DDD6FE', shape: 'wisp' },
  Dragon: { primary: '#6366F1', secondary: '#EC4899', highlight: '#C7D2FE', shape: 'ribbon' },
  Fighting: { primary: '#EF4444', secondary: '#B91C1C', highlight: '#FEF2F2', shape: 'star' },
  Poison: { primary: '#A855F7', secondary: '#7E22CE', highlight: '#F3E8FF', shape: 'bubble' },
  Ground: { primary: '#D97706', secondary: '#92400E', highlight: '#FDE68A', shape: 'debris' },
  Rock: { primary: '#A8A29E', secondary: '#78716C', highlight: '#F5F5F4', shape: 'rock' },
  Steel: { primary: '#94A3B8', secondary: '#64748B', highlight: '#F8FAFC', shape: 'glint' },
  Bug: { primary: '#84CC16', secondary: '#4D7C0F', highlight: '#ECFCCB', shape: 'pulse' },
  Dark: { primary: '#475569', secondary: '#1E293B', highlight: '#CBD5E1', shape: 'slash' },
  Flying: { primary: '#7DD3FC', secondary: '#38BDF8', highlight: '#F0F9FF', shape: 'gust' },
  Normal: { primary: '#CBD5E1', secondary: '#94A3B8', highlight: '#FFFFFF', shape: 'spark' },
};

interface MoveOverride {
  archetype: VfxArchetype;
  variant: MoveVfxSpec['variant'];
  durationMs?: number;
  hitStopMs?: number;
  shakeIntensity?: number;
  particleCount?: number;
}

const MOVE_VFX_OVERRIDES: Record<string, MoveOverride> = {
  // Phase 1 flagship 6 test moves
  thunderbolt: { archetype: 'projectile', variant: 'bolt', durationMs: 480, hitStopMs: 65, shakeIntensity: 3, particleCount: 28 },
  flamethrower: { archetype: 'projectile', variant: 'stream', durationMs: 520, hitStopMs: 55, shakeIntensity: 2, particleCount: 34 },
  earthquake: { archetype: 'area', variant: 'quake', durationMs: 620, hitStopMs: 75, shakeIntensity: 6, particleCount: 36 },
  closecombat: { archetype: 'contact', variant: 'barrage', durationMs: 520, hitStopMs: 75, shakeIntensity: 4, particleCount: 30 },
  swordsdance: { archetype: 'status', variant: 'blades', durationMs: 520, hitStopMs: 0, shakeIntensity: 0, particleCount: 20 },
  surf: { archetype: 'area', variant: 'wave', durationMs: 560, hitStopMs: 65, shakeIntensity: 4, particleCount: 34 },

  // Common competitive Gen 5 archetype mappings across all 17 types
  blueflare: { archetype: 'projectile', variant: 'stream', durationMs: 560, hitStopMs: 75, shakeIntensity: 5, particleCount: 36 },
  fireblast: { archetype: 'projectile', variant: 'stream', durationMs: 540, hitStopMs: 65, shakeIntensity: 4, particleCount: 34 },
  flareblitz: { archetype: 'contact', variant: 'lunge', durationMs: 500, hitStopMs: 70, shakeIntensity: 4, particleCount: 30 },
  hydropump: { archetype: 'beam', variant: 'beam', durationMs: 540, hitStopMs: 65, shakeIntensity: 4, particleCount: 32 },
  scald: { archetype: 'projectile', variant: 'stream', durationMs: 480, hitStopMs: 55, shakeIntensity: 2, particleCount: 28 },
  boltstrike: { archetype: 'projectile', variant: 'bolt', durationMs: 540, hitStopMs: 75, shakeIntensity: 5, particleCount: 34 },
  voltswitch: { archetype: 'projectile', variant: 'bolt', durationMs: 420, hitStopMs: 50, shakeIntensity: 2, particleCount: 24 },
  hyperbeam: { archetype: 'beam', variant: 'beam', durationMs: 560, hitStopMs: 75, shakeIntensity: 5, particleCount: 32 },
  solarbeam: { archetype: 'beam', variant: 'beam', durationMs: 560, hitStopMs: 70, shakeIntensity: 4, particleCount: 30 },
  icebeam: { archetype: 'beam', variant: 'beam', durationMs: 500, hitStopMs: 60, shakeIntensity: 2, particleCount: 28 },
  blizzard: { archetype: 'area', variant: 'blizzard', durationMs: 580, hitStopMs: 65, shakeIntensity: 4, particleCount: 36 },
  iciclecrash: { archetype: 'projectile', variant: 'blizzard', durationMs: 480, hitStopMs: 60, shakeIntensity: 3, particleCount: 28 },
  leafstorm: { archetype: 'area', variant: 'cyclone', durationMs: 560, hitStopMs: 65, shakeIntensity: 4, particleCount: 34 },
  energyball: { archetype: 'projectile', variant: 'orb', durationMs: 460, hitStopMs: 55, shakeIntensity: 2, particleCount: 24 },
  gigadrain: { archetype: 'projectile', variant: 'wisps', durationMs: 480, hitStopMs: 50, shakeIntensity: 2, particleCount: 24 },
  dracometeor: { archetype: 'projectile', variant: 'ribbon', durationMs: 600, hitStopMs: 75, shakeIntensity: 5, particleCount: 36 },
  outrage: { archetype: 'contact', variant: 'barrage', durationMs: 540, hitStopMs: 70, shakeIntensity: 4, particleCount: 32 },
  dragonpulse: { archetype: 'projectile', variant: 'ribbon', durationMs: 500, hitStopMs: 60, shakeIntensity: 3, particleCount: 28 },
  psychic: { archetype: 'projectile', variant: 'rings', durationMs: 500, hitStopMs: 60, shakeIntensity: 3, particleCount: 24 },
  psyshock: { archetype: 'projectile', variant: 'rings', durationMs: 460, hitStopMs: 60, shakeIntensity: 3, particleCount: 24 },
  psystrike: { archetype: 'projectile', variant: 'rings', durationMs: 540, hitStopMs: 70, shakeIntensity: 4, particleCount: 30 },
  shadowball: { archetype: 'projectile', variant: 'wisps', durationMs: 460, hitStopMs: 60, shakeIntensity: 2, particleCount: 24 },
  shadowclaw: { archetype: 'contact', variant: 'slash', durationMs: 440, hitStopMs: 60, shakeIntensity: 3, particleCount: 24 },
  sludgebomb: { archetype: 'projectile', variant: 'bubbles', durationMs: 480, hitStopMs: 55, shakeIntensity: 2, particleCount: 26 },
  toxic: { archetype: 'status', variant: 'bubbles', durationMs: 460, hitStopMs: 0, shakeIntensity: 0, particleCount: 20 },
  darkpulse: { archetype: 'projectile', variant: 'rings', durationMs: 480, hitStopMs: 60, shakeIntensity: 3, particleCount: 26 },
  crunch: { archetype: 'contact', variant: 'slash', durationMs: 440, hitStopMs: 60, shakeIntensity: 3, particleCount: 24 },
  flashcannon: { archetype: 'beam', variant: 'metallic', durationMs: 500, hitStopMs: 60, shakeIntensity: 3, particleCount: 28 },
  bulletpunch: { archetype: 'contact', variant: 'metallic', durationMs: 400, hitStopMs: 55, shakeIntensity: 2, particleCount: 24 },
  stoneedge: { archetype: 'projectile', variant: 'boulders', durationMs: 500, hitStopMs: 70, shakeIntensity: 4, particleCount: 28 },
  rockslide: { archetype: 'area', variant: 'boulders', durationMs: 540, hitStopMs: 65, shakeIntensity: 4, particleCount: 32 },
  bugbuzz: { archetype: 'projectile', variant: 'sonic', durationMs: 480, hitStopMs: 60, shakeIntensity: 3, particleCount: 26 },
  xscissor: { archetype: 'contact', variant: 'slash', durationMs: 440, hitStopMs: 60, shakeIntensity: 3, particleCount: 24 },
  hurricane: { archetype: 'area', variant: 'cyclone', durationMs: 560, hitStopMs: 70, shakeIntensity: 4, particleCount: 34 },
  airslash: { archetype: 'projectile', variant: 'cyclone', durationMs: 460, hitStopMs: 55, shakeIntensity: 2, particleCount: 24 },
  bravebird: { archetype: 'contact', variant: 'lunge', durationMs: 480, hitStopMs: 70, shakeIntensity: 4, particleCount: 28 },
  focusblast: { archetype: 'projectile', variant: 'orb', durationMs: 540, hitStopMs: 70, shakeIntensity: 4, particleCount: 30 },
  aurasphere: { archetype: 'projectile', variant: 'orb', durationMs: 460, hitStopMs: 60, shakeIntensity: 2, particleCount: 26 },
  uturn: { archetype: 'contact', variant: 'lunge', durationMs: 420, hitStopMs: 50, shakeIntensity: 2, particleCount: 20 },
  ironhead: { archetype: 'contact', variant: 'metallic', durationMs: 440, hitStopMs: 60, shakeIntensity: 3, particleCount: 22 },
  discharge: { archetype: 'area', variant: 'radial', durationMs: 520, hitStopMs: 65, shakeIntensity: 4, particleCount: 32 },
  heatwave: { archetype: 'area', variant: 'radial', durationMs: 540, hitStopMs: 60, shakeIntensity: 3, particleCount: 32 },
  calmmind: { archetype: 'status', variant: 'aura', durationMs: 480, hitStopMs: 0, shakeIntensity: 0, particleCount: 18 },
  recover: { archetype: 'status', variant: 'heal', durationMs: 500, hitStopMs: 0, shakeIntensity: 0, particleCount: 20 },
  trick: { archetype: 'status', variant: 'aura', durationMs: 460, hitStopMs: 0, shakeIntensity: 0, particleCount: 18 },
};

const SLASH_RE = /(slash|claw|cut|blade|sword|scissor|aerialace|crunch|bite)/;
const BEAM_RE = /(beam|cannon|hyper|flare|blast|pulse)/;
const AREA_RE = /(quake|surf|discharge|wave|storm|blizzard|eruption|slide|explosion|muddywater|hurricane)/;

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
  const override = MOVE_VFX_OVERRIDES[cleanId];

  if (override) {
    return {
      moveId: cleanId,
      archetype: override.archetype,
      variant: override.variant,
      palette,
      durationMs: override.durationMs ?? 480,
      hitStopMs: override.hitStopMs ?? 60,
      shakeIntensity: override.shakeIntensity ?? 2,
      particleCount: override.particleCount ?? 24,
    };
  }

  if (category === 'Status') {
    return {
      moveId: cleanId,
      archetype: 'status',
      variant: moveType === 'Poison' ? 'bubbles' : 'aura',
      palette,
      durationMs: 450,
      hitStopMs: 0,
      shakeIntensity: 0,
      particleCount: 18,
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
      durationMs: 540,
      hitStopMs: 65,
      shakeIntensity: 4,
      particleCount: 30,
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
      durationMs: 440,
      hitStopMs: 60,
      shakeIntensity: 3,
      particleCount: 24,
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
      durationMs: 500,
      hitStopMs: 60,
      shakeIntensity: 3,
      particleCount: 28,
    };
  }

  return {
    moveId: cleanId,
    archetype: 'projectile',
    variant: getTypeSpecialVariant(moveType),
    palette,
    durationMs: 460,
    hitStopMs: 55,
    shakeIntensity: 2,
    particleCount: 24,
  };
}
