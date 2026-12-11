import { describe, expect, it } from 'vitest';
import { pokemonAudio } from '../src/audio/PokemonAudioEngine';
import { ARENA_CONFIGS, getDefaultArenaForDifficulty } from '../src/graphics/ArenaConfig';
import { BattleCameraController } from '../src/graphics/BattleCameraController';
import { getGlowStamp, getVfxCel, sampleColorRamp } from '../src/graphics/VfxCelAtlas';
import { generateFractalBoltPoints } from '../src/graphics/VfxPrimitives';
import { resolveMoveVfx, TYPE_VFX_PALETTE } from '../src/graphics/VfxRegistry';
import { registerStageAnimator, useBattleStore } from '../src/store/useBattleStore';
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
      const pal = TYPE_VFX_PALETTE[type];
      expect(pal).toBeDefined();
      expect(pal.core).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(pal.deep).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(pal.celKind).toBeTruthy();
      expect(sampleColorRamp(pal, 0)).toBe(pal.core.toLowerCase());
      expect(sampleColorRamp(pal, 1)).toBe(pal.deep.toLowerCase());
      const spec = resolveMoveVfx('unknownmove', type, 'Special');
      expect(spec.palette.primary).toBe(pal.primary);
    }
    expect(resolveMoveVfx('tackle', 'Normal', 'Physical').archetype).toBe('contact');
    expect(resolveMoveVfx('growl', 'Normal', 'Status').archetype).toBe('status');
  });

  it('supports HD-2D cel atlas headless safety, fractal lightning geometry, and Phase 3 signature moves', () => {
    expect(() => getVfxCel('flame', 0, TYPE_VFX_PALETTE.Fire)).not.toThrow();
    expect(() => getGlowStamp('#FDE047')).not.toThrow();

    const boltPts = generateFractalBoltPoints(100, 200, 400, 80, 24, 3, 42);
    expect(boltPts.length).toBe(9);
    expect(boltPts[0]).toEqual({ x: 100, y: 200 });
    expect(boltPts[boltPts.length - 1]).toEqual({ x: 400, y: 80 });

    expect(resolveMoveVfx('thunder', 'Electric', 'Special')).toMatchObject({
      variant: 'thunderstrike',
      aftermath: 'static',
    });
    expect(resolveMoveVfx('xscissor', 'Bug', 'Physical')).toMatchObject({
      archetype: 'contact',
      variant: 'xslash',
    });
    expect(resolveMoveVfx('gigadrain', 'Grass', 'Special')).toMatchObject({
      archetype: 'projectile',
      variant: 'drain',
      aftermath: 'spores',
    });
    expect(resolveMoveVfx('blueflare', 'Fire', 'Special')).toMatchObject({
      variant: 'stream',
      aftermath: 'smoke',
    });
  });

  it('maps Phase 2 moves across all 17 types to expressive variants', () => {
    expect(resolveMoveVfx('dracometeor', 'Dragon', 'Special')).toMatchObject({ archetype: 'projectile', variant: 'ribbon' });
    expect(resolveMoveVfx('blizzard', 'Ice', 'Special')).toMatchObject({ archetype: 'area', variant: 'blizzard' });
    expect(resolveMoveVfx('leafstorm', 'Grass', 'Special')).toMatchObject({ archetype: 'area', variant: 'cyclone' });
    expect(resolveMoveVfx('psychic', 'Psychic', 'Special')).toMatchObject({ archetype: 'projectile', variant: 'rings' });
    expect(resolveMoveVfx('shadowball', 'Ghost', 'Special')).toMatchObject({ archetype: 'projectile', variant: 'wisps' });
    expect(resolveMoveVfx('sludgebomb', 'Poison', 'Special')).toMatchObject({ archetype: 'projectile', variant: 'bubbles' });
    expect(resolveMoveVfx('rockslide', 'Rock', 'Physical')).toMatchObject({ archetype: 'area', variant: 'boulders' });
    expect(resolveMoveVfx('bugbuzz', 'Bug', 'Special')).toMatchObject({ archetype: 'projectile', variant: 'sonic' });
    expect(resolveMoveVfx('flashcannon', 'Steel', 'Special')).toMatchObject({ archetype: 'beam', variant: 'metallic' });
    expect(resolveMoveVfx('crunch', 'Dark', 'Physical')).toMatchObject({ archetype: 'contact', variant: 'slash' });
    expect(resolveMoveVfx('hurricane', 'Flying', 'Special')).toMatchObject({ archetype: 'area', variant: 'cyclone' });
  });

  it('provides valid ArenaConfig objects for all 8 BattleArenaIds and tier-matched default arenas', () => {
    const ids: BattleArenaId[] = ['grassland', 'forest', 'subway', 'cave', 'city', 'league', 'desert', 'snow'];
    for (const id of ids) {
      const cfg = ARENA_CONFIGS[id];
      expect(cfg).toBeDefined();
      expect(cfg.id).toBe(id);
      expect(cfg.palette.skyStops).toHaveLength(4);
      expect(cfg.rimColor.length).toBeGreaterThan(0);
    }
    expect(getDefaultArenaForDifficulty('easy')).toBe('grassland');
    expect(getDefaultArenaForDifficulty('normal')).toBe('forest');
    expect(getDefaultArenaForDifficulty('hard')).toBe('subway');
    expect(getDefaultArenaForDifficulty('master')).toBe('league');
  });

  it('supports timeOfDay, masterVolume, trainerPortraitStyle, and tier default arena in store', async () => {
    const store = useBattleStore.getState();
    store.setTimeOfDay('dusk');
    expect(useBattleStore.getState().timeOfDay).toBe('dusk');
    store.setTrainerPortraitStyle('vs');
    expect(useBattleStore.getState().trainerPortraitStyle).toBe('vs');
    store.setMasterVolume(0.65);
    expect(useBattleStore.getState().masterVolume).toBeCloseTo(0.65);

    store.setDifficulty('hard');
    store.setSpeed('instant');
    store.setTeamPreviewEnabled(false);
    await store.startNewBattle('tier-arena-test');
    expect(useBattleStore.getState().arena).toBe('subway');

    registerStageAnimator(null);
    useBattleStore.getState().returnToSetup();
  }, 15000);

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
