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
    | 'heal';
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

  // Common competitive Gen 5 archetype mappings
  hyperbeam: { archetype: 'beam', variant: 'beam', durationMs: 560, hitStopMs: 75, shakeIntensity: 5, particleCount: 32 },
  solarbeam: { archetype: 'beam', variant: 'beam', durationMs: 560, hitStopMs: 70, shakeIntensity: 4, particleCount: 30 },
  icebeam: { archetype: 'beam', variant: 'beam', durationMs: 500, hitStopMs: 60, shakeIntensity: 2, particleCount: 28 },
  shadowball: { archetype: 'projectile', variant: 'orb', durationMs: 460, hitStopMs: 60, shakeIntensity: 2, particleCount: 22 },
  uturn: { archetype: 'contact', variant: 'lunge', durationMs: 420, hitStopMs: 50, shakeIntensity: 2, particleCount: 20 },
  ironhead: { archetype: 'contact', variant: 'lunge', durationMs: 440, hitStopMs: 60, shakeIntensity: 3, particleCount: 22 },
  discharge: { archetype: 'area', variant: 'radial', durationMs: 520, hitStopMs: 65, shakeIntensity: 4, particleCount: 32 },
  heatwave: { archetype: 'area', variant: 'radial', durationMs: 540, hitStopMs: 60, shakeIntensity: 3, particleCount: 32 },
  calmmind: { archetype: 'status', variant: 'aura', durationMs: 480, hitStopMs: 0, shakeIntensity: 0, particleCount: 18 },
  recover: { archetype: 'status', variant: 'heal', durationMs: 500, hitStopMs: 0, shakeIntensity: 0, particleCount: 20 },
  trick: { archetype: 'status', variant: 'aura', durationMs: 460, hitStopMs: 0, shakeIntensity: 0, particleCount: 18 },
};

const SLASH_RE = /(slash|claw|cut|blade|sword|scissor|aerialace)/;
const BEAM_RE = /(beam|cannon|hyper|flare|blast|pulse|cannon)/;
const AREA_RE = /(quake|surf|discharge|wave|storm|blizzard|eruption|slide|explosion|muddywater)/;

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
      variant: 'aura',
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
      variant: moveType === 'Ground' || moveType === 'Rock' ? 'quake' : moveType === 'Water' ? 'wave' : 'radial',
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
      variant: SLASH_RE.test(cleanId) ? 'slash' : 'lunge',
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
      variant: 'beam',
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
    variant: moveType === 'Electric' ? 'bolt' : 'orb',
    palette,
    durationMs: 460,
    hitStopMs: 55,
    shakeIntensity: 2,
    particleCount: 24,
  };
}
