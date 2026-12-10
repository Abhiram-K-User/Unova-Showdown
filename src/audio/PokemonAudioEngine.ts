import { getSpriteId } from '../engine/Gen5Data';
import type { StatusId, WeatherId } from '../types/battle';

export interface BattleTrack {
  id: string;
  title: string;
  url: string;
}

export const BATTLE_SOUNDTRACKS: readonly BattleTrack[] = [
  { id: 'bw-trainer', title: 'Unova Trainer (BW)', url: 'https://play.pokemonshowdown.com/audio/bw-trainer.mp3' },
  { id: 'bw-rival', title: 'Unova Rival (BW)', url: 'https://play.pokemonshowdown.com/audio/bw-rival.mp3' },
  { id: 'bw-subway-trainer', title: 'Battle Subway (BW)', url: 'https://play.pokemonshowdown.com/audio/bw-subway-trainer.mp3' },
  { id: 'bw2-rival', title: 'Unova Rival (BW2)', url: 'https://play.pokemonshowdown.com/audio/bw2-rival.mp3' },
  { id: 'bw2-kanto-gym-leader', title: 'PWT Kanto Gym Leader (BW2)', url: 'https://play.pokemonshowdown.com/audio/bw2-kanto-gym-leader.mp3' },
  { id: 'bw2-homika-dogars', title: 'Virbank Gym / Dogars (BW2)', url: 'https://play.pokemonshowdown.com/audio/bw2-homika-dogars.mp3' },
  { id: 'dpp-trainer', title: 'Sinnoh Trainer (DPP)', url: 'https://play.pokemonshowdown.com/audio/dpp-trainer.mp3' },
  { id: 'dpp-rival', title: 'Sinnoh Rival (DPP)', url: 'https://play.pokemonshowdown.com/audio/dpp-rival.mp3' },
  { id: 'hgss-johto-trainer', title: 'Johto Trainer (HGSS)', url: 'https://play.pokemonshowdown.com/audio/hgss-johto-trainer.mp3' },
  { id: 'hgss-kanto-trainer', title: 'Kanto Trainer (HGSS)', url: 'https://play.pokemonshowdown.com/audio/hgss-kanto-trainer.mp3' },
  { id: 'oras-trainer', title: 'Hoenn Trainer (ORAS)', url: 'https://play.pokemonshowdown.com/audio/oras-trainer.mp3' },
  { id: 'oras-rival', title: 'Hoenn Rival (ORAS)', url: 'https://play.pokemonshowdown.com/audio/oras-rival.mp3' },
  { id: 'xy-trainer', title: 'Kalos Trainer (XY)', url: 'https://play.pokemonshowdown.com/audio/xy-trainer.mp3' },
  { id: 'xy-rival', title: 'Kalos Rival (XY)', url: 'https://play.pokemonshowdown.com/audio/xy-rival.mp3' },
  { id: 'sm-trainer', title: 'Alola Trainer (SM)', url: 'https://play.pokemonshowdown.com/audio/sm-trainer.mp3' },
  { id: 'sm-rival', title: 'Alola Rival (SM)', url: 'https://play.pokemonshowdown.com/audio/sm-rival.mp3' },
  { id: 'colosseum-miror-b', title: 'Miror B. Retro (Colosseum)', url: 'https://play.pokemonshowdown.com/audio/colosseum-miror-b.mp3' },
  { id: 'xd-miror-b', title: 'Miror B. Salsa (XD)', url: 'https://play.pokemonshowdown.com/audio/xd-miror-b.mp3' },
  { id: 'spl-elite4', title: 'Elite Four Remix (SPL)', url: 'https://play.pokemonshowdown.com/audio/spl-elite4.mp3' },
];

const AUDIO_STORAGE_KEY = 'unova_showdown_audio_v1';

interface StoredAudioPrefs {
  sfxEnabled: boolean;
  bgmEnabled: boolean;
  sfxVolume: number;
  bgmVolume: number;
}

function loadAudioPrefs(): StoredAudioPrefs {
  if (typeof localStorage === 'undefined') {
    return { sfxEnabled: true, bgmEnabled: false, sfxVolume: 0.7, bgmVolume: 0.35 };
  }
  try {
    const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
    if (!raw) return { sfxEnabled: true, bgmEnabled: false, sfxVolume: 0.7, bgmVolume: 0.35 };
    const parsed = JSON.parse(raw) as Partial<StoredAudioPrefs>;
    return {
      sfxEnabled: parsed.sfxEnabled ?? true,
      bgmEnabled: parsed.bgmEnabled ?? false,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(1, parsed.sfxVolume)) : 0.7,
      bgmVolume: typeof parsed.bgmVolume === 'number' ? Math.max(0, Math.min(1, parsed.bgmVolume)) : 0.35,
    };
  } catch {
    return { sfxEnabled: true, bgmEnabled: false, sfxVolume: 0.7, bgmVolume: 0.35 };
  }
}

class PokemonAudioEngine {
  private ctx: AudioContext | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private cryCache = new Map<string, HTMLAudioElement>();
  public sfxEnabled: boolean;
  public bgmEnabled: boolean;
  public sfxVolume: number;
  public bgmVolume: number;
  private currentTrack: BattleTrack | null = null;
  private lastTrackId: string | null = null;

  constructor() {
    const prefs = loadAudioPrefs();
    this.sfxEnabled = prefs.sfxEnabled;
    this.bgmEnabled = prefs.bgmEnabled;
    this.sfxVolume = prefs.sfxVolume;
    this.bgmVolume = prefs.bgmVolume;
  }

  private savePrefs() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(
        AUDIO_STORAGE_KEY,
        JSON.stringify({
          sfxEnabled: this.sfxEnabled,
          bgmEnabled: this.bgmEnabled,
          sfxVolume: this.sfxVolume,
          bgmVolume: this.bgmVolume,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
    this.savePrefs();
  }

  public setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    this.savePrefs();
  }

  public setBgmVolume(vol: number) {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    if (this.bgmAudio) {
      this.bgmAudio.volume = this.bgmVolume * 0.5;
    }
    this.savePrefs();
  }

  public setBgmEnabled(enabled: boolean) {
    this.bgmEnabled = enabled;
    this.savePrefs();
    if (enabled) {
      this.playBGM();
    } else {
      this.stopBGM(false);
    }
  }

  public getCurrentTrack(): BattleTrack | null {
    return this.currentTrack;
  }

  public pickRandomTrack(): BattleTrack {
    const pool =
      BATTLE_SOUNDTRACKS.length > 1 && this.lastTrackId
        ? BATTLE_SOUNDTRACKS.filter((t) => t.id !== this.lastTrackId)
        : BATTLE_SOUNDTRACKS;
    const track = pool[Math.floor(Math.random() * pool.length)];
    this.currentTrack = track;
    this.lastTrackId = track.id;
    return track;
  }

  private startTrackPlayback(track: BattleTrack) {
    if (!this.bgmEnabled || typeof Audio === 'undefined') return;

    if (this.bgmAudio && this.bgmAudio.src === track.url) {
      this.bgmAudio.volume = Math.max(0, Math.min(1, this.bgmVolume * 0.5));
      if (this.bgmAudio.paused) void this.bgmAudio.play().catch(() => {});
      return;
    }

    this.stopBGM(false);
    const audio = new Audio(track.url);
    audio.loop = true;
    audio.volume = Math.max(0, Math.min(1, this.bgmVolume * 0.5));
    this.bgmAudio = audio;
    void audio.play().catch(() => {});
  }

  public playRandomBGM(): BattleTrack {
    const track = this.pickRandomTrack();
    this.startTrackPlayback(track);
    return track;
  }

  public playBGM(): BattleTrack {
    const track = this.currentTrack ?? this.pickRandomTrack();
    this.startTrackPlayback(track);
    return track;
  }

  public stopBGM(clearTrack = false) {
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.currentTime = 0;
      this.bgmAudio = null;
    }
    if (clearTrack) {
      this.currentTrack = null;
    }
  }

  public playCry(species: string, num: number, fainted = false) {
    if (!this.sfxEnabled || typeof Audio === 'undefined') return;
    const id = getSpriteId(species);
    const primaryUrl =
      num > 0
        ? `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/legacy/${num}.ogg`
        : `https://play.pokemonshowdown.com/audio/cries/${id}.mp3`;
    const fallbackUrl = `https://play.pokemonshowdown.com/audio/cries/${id}.mp3`;

    const playUrl = (url: string, allowFallback: boolean) => {
      const audio = new Audio(url);
      audio.volume = Math.max(0, Math.min(1, this.sfxVolume * 0.72));
      audio.playbackRate = fainted ? 0.72 : 1.0;
      if (allowFallback) {
        audio.onerror = () => {
          if (url !== fallbackUrl) playUrl(fallbackUrl, false);
        };
      }
      this.cryCache.set(`${id}-${fainted}`, audio);
      void audio.play().catch(() => {
        if (allowFallback && url !== fallbackUrl) playUrl(fallbackUrl, false);
      });
    };

    playUrl(primaryUrl, true);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'square',
    gainPeak = 0.14,
    delay = 0
  ) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    const scaledGain = gainPeak * this.sfxVolume;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(scaledGain, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, filterFreq: number, gainPeak = 0.18, delay = 0) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
  }

  public sfxUiClick() {
    this.playTone(980, 1320, 0.045, 'square', 0.07);
  }

  public sfxBallThrow() {
    this.playTone(320, 880, 0.14, 'triangle', 0.11);
    this.playTone(1150, 1520, 0.09, 'sine', 0.1, 0.15);
  }

  public sfxMoveAttack(category: 'Physical' | 'Special' | 'Status', moveType = 'Normal') {
    if (moveType === 'Electric') {
      this.playTone(1350, 620, 0.09, 'sawtooth', 0.11);
      this.playTone(1680, 740, 0.1, 'square', 0.09, 0.05);
      return;
    }
    if (moveType === 'Fire') {
      this.playNoise(0.24, 950, 0.19);
      this.playTone(240, 440, 0.18, 'sawtooth', 0.09);
      return;
    }
    if (moveType === 'Water') {
      this.playNoise(0.22, 1650, 0.16);
      this.playTone(380, 760, 0.16, 'sine', 0.1);
      return;
    }
    if (moveType === 'Ice') {
      this.playTone(1650, 2240, 0.12, 'sine', 0.1);
      this.playTone(1980, 2500, 0.11, 'triangle', 0.08, 0.05);
      return;
    }
    if (moveType === 'Psychic' || moveType === 'Ghost') {
      this.playTone(540, 860, 0.18, 'sine', 0.1);
      this.playTone(810, 420, 0.18, 'triangle', 0.08, 0.06);
      return;
    }
    if (moveType === 'Rock' || moveType === 'Ground') {
      this.playNoise(0.2, 340, 0.22);
      this.playTone(140, 65, 0.2, 'sawtooth', 0.12);
      return;
    }

    if (category === 'Physical') {
      this.playNoise(0.14, 900, 0.16);
      this.playTone(260, 110, 0.12, 'sawtooth', 0.1);
    } else if (category === 'Special') {
      this.playTone(440, 960, 0.2, 'sine', 0.12);
      this.playTone(660, 1320, 0.18, 'triangle', 0.08, 0.04);
    } else {
      this.playTone(520, 780, 0.15, 'sine', 0.09);
    }
  }

  public sfxHit(effectiveness?: 'super' | 'resisted' | 'immune', isCrit?: boolean) {
    if (effectiveness === 'immune') {
      this.playTone(200, 140, 0.12, 'triangle', 0.08);
      return;
    }
    if (isCrit) {
      this.playNoise(0.22, 1600, 0.25);
      this.playTone(880, 220, 0.18, 'sawtooth', 0.16);
      this.playTone(1240, 620, 0.14, 'square', 0.11, 0.03);
      return;
    }
    if (effectiveness === 'super') {
      this.playNoise(0.18, 1200, 0.22);
      this.playTone(520, 180, 0.16, 'square', 0.14);
      this.playTone(780, 320, 0.14, 'sawtooth', 0.12, 0.04);
    } else if (effectiveness === 'resisted') {
      this.playNoise(0.1, 420, 0.14);
      this.playTone(170, 90, 0.12, 'triangle', 0.12);
    } else {
      this.playNoise(0.14, 800, 0.18);
      this.playTone(300, 120, 0.14, 'square', 0.12);
    }
  }

  public sfxLowHpWarning() {
    this.playTone(880, 880, 0.08, 'square', 0.06, 0);
    this.playTone(660, 660, 0.08, 'square', 0.06, 0.11);
  }

  public sfxBoost(isUnboost: boolean) {
    const notes = isUnboost ? [784, 659, 523, 392] : [392, 523, 659, 880];
    notes.forEach((f, idx) => {
      this.playTone(f, f * (isUnboost ? 0.94 : 1.05), 0.08, 'triangle', 0.1, idx * 0.055);
    });
  }

  public sfxHeal() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playTone(f, f, 0.1, 'sine', 0.11, idx * 0.06);
    });
  }

  public sfxStatus(status: StatusId) {
    if (status === 'par') {
      this.playTone(1200, 600, 0.08, 'sawtooth', 0.12);
      this.playTone(1400, 700, 0.08, 'square', 0.1, 0.07);
    } else if (status === 'brn') {
      this.playNoise(0.2, 1800, 0.16);
      this.playTone(360, 220, 0.16, 'sawtooth', 0.09);
    } else if (status === 'psn' || status === 'tox') {
      this.playTone(340, 480, 0.09, 'sine', 0.11);
      this.playTone(280, 420, 0.09, 'sine', 0.11, 0.09);
    } else if (status === 'slp') {
      this.playTone(587, 440, 0.16, 'sine', 0.09);
      this.playTone(440, 330, 0.2, 'sine', 0.09, 0.14);
    } else if (status === 'frz') {
      this.playTone(1560, 1980, 0.15, 'sine', 0.1);
      this.playTone(2090, 2400, 0.16, 'triangle', 0.08, 0.06);
    }
  }

  public sfxWeather(weather: WeatherId | null) {
    if (!weather) return;
    if (weather === 'RainDance') this.playNoise(0.25, 2200, 0.08);
    else if (weather === 'Sandstorm') this.playNoise(0.25, 750, 0.1);
    else if (weather === 'SunnyDay') this.playTone(660, 880, 0.2, 'sine', 0.08);
    else if (weather === 'Hail') this.playTone(1400, 1800, 0.15, 'triangle', 0.08);
  }

  public sfxVictory(won: boolean) {
    if (won) {
      const fanfare = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      const times = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
      fanfare.forEach((f, i) => {
        this.playTone(f, f, i === fanfare.length - 1 ? 0.38 : 0.12, 'square', 0.1, times[i]);
      });
    } else {
      const sad = [392, 349.23, 329.63, 261.63];
      sad.forEach((f, i) => {
        this.playTone(f, f * 0.96, 0.18, 'triangle', 0.1, i * 0.14);
      });
    }
  }
}

export const pokemonAudio = new PokemonAudioEngine();
