import { describe, expect, it } from 'vitest';
import { BATTLE_SOUNDTRACKS, pokemonAudio } from '../src/audio/PokemonAudioEngine';

describe('Randomized Battle Soundtracks', () => {
  it('provides 19 unique verified Showdown MP3 tracks', () => {
    expect(BATTLE_SOUNDTRACKS).toHaveLength(19);
    const ids = new Set(BATTLE_SOUNDTRACKS.map((t) => t.id));
    const urls = new Set(BATTLE_SOUNDTRACKS.map((t) => t.url));
    expect(ids.size).toBe(19);
    expect(urls.size).toBe(19);
    for (const track of BATTLE_SOUNDTRACKS) {
      expect(track.title.length).toBeGreaterThan(0);
      expect(track.url).toMatch(/^https:\/\/play\.pokemonshowdown\.com\/audio\/[a-z0-9-]+\.mp3$/);
    }
  });

  it('avoids repeating the same track on consecutive pickRandomTrack calls', () => {
    let prev = pokemonAudio.pickRandomTrack();
    for (let i = 0; i < 30; i++) {
      const next = pokemonAudio.pickRandomTrack();
      expect(next.id).not.toBe(prev.id);
      prev = next;
    }
  });

  it('tracks current battle soundtrack on playRandomBGM and clears it on stopBGM(true)', () => {
    const track = pokemonAudio.playRandomBGM();
    expect(BATTLE_SOUNDTRACKS.some((t) => t.id === track.id)).toBe(true);
    expect(pokemonAudio.getCurrentTrack()?.id).toBe(track.id);

    pokemonAudio.stopBGM(true);
    expect(pokemonAudio.getCurrentTrack()).toBeNull();
  });
});
