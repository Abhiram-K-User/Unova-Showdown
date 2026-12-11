import type { PokemonSet } from '@pkmn/sim';
import { describe, expect, it } from 'vitest';
import { chooseAIMove } from '../src/ai/chooseAIMove';
import { BattleSession } from '../src/engine/BattleSession';

function makeSet(overrides: Partial<PokemonSet> & { species: string; moves: string[] }): PokemonSet {
  return {
    name: overrides.species,
    species: overrides.species,
    item: overrides.item ?? 'Leftovers',
    ability: overrides.ability ?? '',
    moves: overrides.moves,
    nature: overrides.nature ?? 'Serious',
    gender: overrides.gender ?? 'M',
    evs: overrides.evs ?? { hp: 84, atk: 84, def: 84, spa: 84, spd: 84, spe: 84 },
    ivs: overrides.ivs ?? { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
    level: overrides.level ?? 80,
  };
}

describe('AI Tactics: Substitute awareness & balanced switching', () => {
  it('Normal, Hard, and Master AI never use blocked status moves into an active Substitute', () => {
    const p1Team: PokemonSet[] = [
      makeSet({
        species: 'Gengar',
        ability: 'Levitate',
        moves: ['Substitute', 'Shadow Ball', 'Focus Blast', 'Disable'],
      }),
      makeSet({
        species: 'Blissey',
        ability: 'Natural Cure',
        moves: ['Seismic Toss', 'Soft-Boiled', 'Toxic', 'Protect'],
      }),
    ];
    const p2Team: PokemonSet[] = [
      makeSet({
        species: 'Rotom-Wash',
        ability: 'Levitate',
        moves: ['Will-O-Wisp', 'Thunder Wave', 'Toxic', 'Volt Switch'],
      }),
      makeSet({
        species: 'Ferrothorn',
        ability: 'Iron Barbs',
        moves: ['Leech Seed', 'Thunder Wave', 'Gyro Ball', 'Power Whip'],
      }),
    ];

    const session = new BattleSession({
      p1Team,
      p2Team,
      teamPreview: false,
      customTeamMode: true,
    });
    session.consumeNewEvents();

    // Turn 1: Gengar sets up Substitute while Rotom-W uses Volt Switch? No, let Rotom-W miss or use Will-O-Wisp on T1
    // Gengar is faster, so Gengar sets up Substitute BEFORE Rotom-W acts; on Turn 2 Gengar has an active Substitute!
    session.submitPlayerChoice('move 1'); // Substitute
    session.submitAIChoice('move 1'); // Will-O-Wisp (fails into Sub on T1)
    session.consumeNewEvents();

    expect(session.battle.p1.active[0]?.volatiles['substitute']).toBeTruthy();

    const fairPayload = session.getAIRequestPayload(true, false);
    const cheatPayload = session.getAIRequestPayload(true, true);
    expect(fairPayload.opponentActive?.volatiles).toContain('substitute');

    // Moves 1, 2, 3 are Will-O-Wisp, Thunder Wave, Toxic (all blocked by Substitute). Move 4 is Volt Switch.
    for (const diff of ['normal', 'hard', 'master'] as const) {
      const choice = chooseAIMove(diff, fairPayload);
      expect(['move 1', 'move 2', 'move 3']).not.toContain(choice);
    }

    const masterCheatChoice = chooseAIMove('master', cheatPayload);
    expect(['move 1', 'move 2', 'move 3']).not.toContain(masterCheatChoice);
  });

  it('Hard and Master AI switch out when Choice-locked into an immunity with a healthy resist on bench', () => {
    const p1Team: PokemonSet[] = [
      makeSet({
        species: 'Skarmory',
        ability: 'Sturdy',
        moves: ['Brave Bird', 'Roost', 'Spikes', 'Whirlwind'],
      }),
      makeSet({
        species: 'Tyranitar',
        ability: 'Sand Stream',
        moves: ['Crunch', 'Stone Edge', 'Pursuit', 'Earthquake'],
      }),
    ];
    const p2Team: PokemonSet[] = [
      makeSet({
        species: 'Landorus',
        item: 'Choice Scarf',
        ability: 'Sand Force',
        moves: ['Earthquake', 'Stone Edge', 'U-turn', 'Hidden Power Ice'],
      }),
      makeSet({
        species: 'Heatran',
        item: 'Leftovers',
        ability: 'Flash Fire',
        moves: ['Lava Plume', 'Earth Power', 'Stealth Rock', 'Protect'],
      }),
    ];

    const session = new BattleSession({
      p1Team,
      p2Team,
      teamPreview: false,
      customTeamMode: true,
    });
    session.consumeNewEvents();

    // Turn 1: Landorus locks into Earthquake against Skarmory (immune!)
    session.submitPlayerChoice('move 3'); // Spikes
    session.submitAIChoice('move 1'); // Earthquake (locks Choice Scarf!)
    session.consumeNewEvents();

    const fairPayload = session.getAIRequestPayload(true, false);
    const cheatPayload = session.getAIRequestPayload(true, true);

    expect(chooseAIMove('hard', fairPayload)).toBe('switch 2');
    expect(chooseAIMove('master', fairPayload)).toBe('switch 2');
    expect(chooseAIMove('master', cheatPayload)).toBe('switch 2');
  });

  it('Hard and Master AI switch out of a terrible losing matchup when a safe counter is on the bench', () => {
    const p1Team: PokemonSet[] = [
      makeSet({
        species: 'Heatran',
        ability: 'Flash Fire',
        moves: ['Fire Blast', 'Earth Power', 'Stealth Rock', 'Toxic'],
      }),
    ];
    const p2Team: PokemonSet[] = [
      makeSet({
        species: 'Ferrothorn',
        ability: 'Iron Barbs',
        moves: ['Power Whip', 'Gyro Ball', 'Stealth Rock', 'Leech Seed'],
      }),
      makeSet({
        species: 'Gastrodon',
        ability: 'Storm Drain',
        moves: ['Earth Power', 'Scald', 'Recover', 'Toxic'],
      }),
    ];

    const session = new BattleSession({
      p1Team,
      p2Team,
      teamPreview: false,
      customTeamMode: true,
    });
    session.consumeNewEvents();

    const fairPayload = session.getAIRequestPayload(true, false);
    const cheatPayload = session.getAIRequestPayload(true, true);

    // Ferrothorn is 4x weak to Fire Blast and does almost nothing to Heatran; Gastrodon walls & KOs Heatran
    expect(chooseAIMove('hard', fairPayload)).toBe('switch 2');
    expect(chooseAIMove('master', fairPayload)).toBe('switch 2');
    expect(chooseAIMove('master', cheatPayload)).toBe('switch 2');
  });

  it('Hard and Master AI do not oscillate switches back and forth on consecutive turns', () => {
    const p1Team: PokemonSet[] = [
      makeSet({
        species: 'Politoed',
        ability: 'Drizzle',
        moves: ['Scald', 'Ice Beam', 'Toxic', 'Protect'],
      }),
    ];
    const p2Team: PokemonSet[] = [
      makeSet({
        species: 'Jellicent',
        ability: 'Water Absorb',
        moves: ['Shadow Ball', 'Scald', 'Recover', 'Will-O-Wisp'],
      }),
      makeSet({
        species: 'Gastrodon',
        ability: 'Storm Drain',
        moves: ['Earth Power', 'Scald', 'Recover', 'Toxic'],
      }),
    ];

    const session = new BattleSession({
      p1Team,
      p2Team,
      teamPreview: false,
      customTeamMode: true,
    });
    session.consumeNewEvents();

    // Simulate that AI just voluntarily switched from Gastrodon -> Jellicent on the previous turn
    const fairPayload = {
      ...session.getAIRequestPayload(true, false),
      consecutiveAISwitches: 1,
      lastAISwitchedOutSpecies: 'Gastrodon',
    };
    const cheatPayload = {
      ...session.getAIRequestPayload(true, true),
      consecutiveAISwitches: 1,
      lastAISwitchedOutSpecies: 'Gastrodon',
    };

    // Jellicent has a safe/even matchup vs Politoed and should attack/act rather than immediately bouncing back to Gastrodon
    expect(chooseAIMove('hard', fairPayload).startsWith('move ')).toBe(true);
    expect(chooseAIMove('master', fairPayload).startsWith('move ')).toBe(true);
    expect(chooseAIMove('master', cheatPayload).startsWith('move ')).toBe(true);
  });

  it('Normal, Hard, and Master AI never chain consecutive Protect moves when stall volatile is active', () => {
    const p1Team: PokemonSet[] = [
      makeSet({
        species: 'Blissey',
        ability: 'Natural Cure',
        moves: ['Seismic Toss', 'Soft-Boiled', 'Toxic', 'Protect'],
      }),
    ];
    const p2Team: PokemonSet[] = [
      makeSet({
        species: 'Vaporeon',
        item: 'Leftovers',
        ability: 'Water Absorb',
        moves: ['Protect', 'Scald', 'Ice Beam', 'Wish'],
      }),
    ];

    const session = new BattleSession({
      p1Team,
      p2Team,
      teamPreview: false,
      customTeamMode: true,
    });
    session.consumeNewEvents();

    // Turn 1: Vaporeon uses Protect, which sets the `stall` volatile for Turn 2
    session.submitPlayerChoice('move 1'); // Seismic Toss (blocked by Protect)
    session.submitAIChoice('move 1'); // Protect
    session.consumeNewEvents();

    const fairPayload = session.getAIRequestPayload(true, false);
    const cheatPayload = session.getAIRequestPayload(true, true);

    expect(fairPayload.aiActive?.volatiles).toContain('stall');
    expect(chooseAIMove('normal', fairPayload)).not.toBe('move 1');
    expect(chooseAIMove('hard', fairPayload)).not.toBe('move 1');
    expect(chooseAIMove('master', fairPayload)).not.toBe('move 1');
    expect(chooseAIMove('master', cheatPayload)).not.toBe('move 1');
  });
});
