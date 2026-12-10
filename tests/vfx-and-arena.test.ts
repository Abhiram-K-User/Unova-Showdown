import { describe, expect, it } from 'vitest';
import { pokemonAudio } from '../src/audio/PokemonAudioEngine';
import { ARENA_CONFIGS, getDefaultArenaForDifficulty } from '../src/graphics/ArenaConfig';
import { BattleCameraController } from '../src/graphics/BattleCameraController';
import { resolveMoveVfx, TYPE_VFX_PALETTE } from '../src/graphics/VfxRegistry';
import type { BattleArenaId } from '../src/types/battle';

describe('Data-Driven VFX Registry, Arena Configs & Web Audio Synth', () => {
  it('maps the 6 Phase 1 flagship moves to their expected archetypes and variants', () => {
    expect(resolveMoveVfx('thunderbolt', 'Electric', 'Special')).toMatchObject({
      archetype: 'projectile',
      variant: 'bolt',
    });
    expect(resolveMoveVfx('flamethrower', 'Fire', 'Special')).toMatchObject({
      archetype: 'projectile',
      variant: 'stream',
    });
    expect(resolveMoveVfx('earthquake', 'Ground', 'Physical')).toMatchObject({
      archetype: 'area',
      variant: 'quake',
    });
    expect(resolveMoveVfx('closecombat', 'Fighting', 'Physical')).toMatchObject({
      archetype: 'contact',
      variant: 'barrage',
    });
    expect(resolveMoveVfx('swordsdance', 'Normal', 'Status')).toMatchObject({
      archetype: 'status',
      variant: 'blades',
    });
    expect(resolveMoveVfx('surf', 'Water', 'Special')).toMatchObject({
      archetype: 'area',
      variant: 'wave',
    });
  });

  it('provides palettes for all 17 Gen 5 Pokémon types and falls back cleanly by category', () => {
    const gen5Types = [
      'Fire',
      'Water',
      'Electric',
      'Ice',
      'Grass',
      'Psychic',
      'Ghost',
      'Dragon',
      'Fighting',
      'Poison',
      'Ground',
      'Rock',
      'Steel',
      'Bug',
      'Dark',
      'Flying',
      'Normal',
    ];
    for (const type of gen5Types) {
      expect(TYPE_VFX_PALETTE[type]).toBeDefined();
      const spec = resolveMoveVfx('unknownmove', type, 'Special');
      expect(spec.palette.primary).toBe(TYPE_VFX_PALETTE[type].primary);
    }
    expect(resolveMoveVfx('tackle', 'Normal', 'Physical').archetype).toBe('contact');
    expect(resolveMoveVfx('growl', 'Normal', 'Status').archetype).toBe('status');
  });

  it('provides valid ArenaConfig objects for every BattleArenaId including Chargestone Cavern and Route 10', () => {
    const ids: BattleArenaId[] = ['grassland', 'cave', 'city', 'league', 'desert', 'snow'];
    for (const id of ids) {
      const cfg = ARENA_CONFIGS[id];
      expect(cfg).toBeDefined();
      expect(cfg.id).toBe(id);
      expect(cfg.palette.skyStops).toHaveLength(4);
      expect(cfg.rimColor.length).toBeGreaterThan(0);
    }
    expect(getDefaultArenaForDifficulty('easy')).toBe('grassland');
    expect(getDefaultArenaForDifficulty('hard')).toBe('cave');
    expect(getDefaultArenaForDifficulty('master')).toBe('league');
  });

  it('safely invokes synthesized SFX and low-HP loop helpers without throwing in headless env', () => {
    expect(() => {
      pokemonAudio.sfxUiClick();
      pokemonAudio.sfxUiConfirm();
      pokemonAudio.sfxUiCancel();
      pokemonAudio.sfxTextBlip();
      pokemonAudio.sfxBallThrow();
      pokemonAudio.sfxMoveAttack('Special', 'Electric');
      pokemonAudio.sfxMoveAttack('Physical', 'Fighting');
      pokemonAudio.sfxMoveAttack('Physical', 'Ground');
      pokemonAudio.sfxHit('super', true);
      pokemonAudio.sfxHit('resisted', false);
      pokemonAudio.sfxFaint();
      pokemonAudio.startLowHpLoop();
      pokemonAudio.stopLowHpLoop();
    }).not.toThrow();
  });

  it('resolves BattleCameraController shots cleanly even when disabled or interrupted', async () => {
    const cam = new BattleCameraController();
    cam.setOptions({ enabled: false, reducedMotion: true });
    await expect(cam.shot('p1', { scale: 1.08, duration: 200 })).resolves.toBeUndefined();
    expect(cam.parallaxOffset).toEqual({ x: 0, y: 0 });
    cam.shake(6, 200);
    cam.destroy();
  });
});
