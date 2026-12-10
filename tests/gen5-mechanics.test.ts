import { Battle, Teams } from '@pkmn/sim';
import { describe, expect, it } from 'vitest';
import { estimateGen5Damage } from '../src/engine/DamageCalc';
import { dex5, getTypeEffectiveness } from '../src/engine/Gen5Data';

describe('Gen 5 Mechanics & Data Enforcement', () => {
  it('enforces Gen 5 type chart (no Fairy, Steel resists Ghost/Dark)', () => {
    expect(dex5.species.get('Clefable').types).toEqual(['Normal']);
    expect(dex5.species.get('Gardevoir').types).toEqual(['Psychic']);
    expect(getTypeEffectiveness('Ghost', ['Steel'])).toBe(0.5);
    expect(getTypeEffectiveness('Dark', ['Steel'])).toBe(0.5);
    expect(getTypeEffectiveness('Dragon', ['Normal'])).toBe(1);
  });

  it('uses Gen 5 move base powers (e.g. Thunderbolt 95 BP, Surf 95 BP, Draco Meteor 140 BP)', () => {
    expect(dex5.moves.get('thunderbolt').basePower).toBe(95);
    expect(dex5.moves.get('surf').basePower).toBe(95);
    expect(dex5.moves.get('dracometeor').basePower).toBe(140);
  });

  it('runs permanent Drizzle rain in Gen 5 Battle', () => {
    const t1 = Teams.unpack('Politoed||leftovers|drizzle|scald,icebeam,toxic,protect||85,85,85,85,85,85||M||80|');
    const t2 = Teams.unpack('Ferrothorn||leftovers|ironbarbs|stealthrock,powerwhip,leechseed,gyroball||85,85,85,85,85,85||M||80|');
    const battle = new Battle({
      formatid: 'gen5ou',
      p1: { name: 'You', team: Teams.pack(t1!) },
      p2: { name: 'AI', team: Teams.pack(t2!) },
    });
    battle.choose('p1', 'team 1');
    battle.choose('p2', 'team 1');
    expect(battle.field.weather).toBe('raindance');
    // Advance 6 turns; Gen 5 Drizzle stays active permanently
    for (let i = 0; i < 6; i++) {
      battle.choose('p1', 'move 4');
      battle.choose('p2', 'move 1');
    }
    expect(battle.field.weather).toBe('raindance');
  });

  it('resets Gen 5 sleep counter on switch-out', () => {
    const t1 = Teams.unpack(
      'Breloom||toxicorb|poisonheal|spore,seedbomb,superpower,substitute||85,85,85,85,85,85||M||80|]' +
        'Starmie||lifeorb|naturalcure|surf,thunderbolt,icebeam,recover||85,85,85,85,85,85||N||80|'
    );
    const t2 = Teams.unpack(
      'Snorlax||leftovers|thickfat|bodyslam,crunch,earthquake,rest||85,85,85,85,85,85||M||80|]' +
        'Skarmory||leftovers|sturdy|bravebird,roost,spikes,whirlwind||85,85,85,85,85,85||M||80|'
    );
    const battle = new Battle({
      formatid: 'gen5ou',
      seed: [42, 42, 42, 42],
      p1: { name: 'You', team: Teams.pack(t1!) },
      p2: { name: 'AI', team: Teams.pack(t2!) },
    });
    battle.choose('p1', 'team 12');
    battle.choose('p2', 'team 12');
    battle.choose('p1', 'move 1'); // Spore
    battle.choose('p2', 'move 1');
    expect(battle.p2.active[0].status).toBe('slp');
    const initialSleepStart = battle.p2.active[0].statusState.startTime;
    // Switch Snorlax out (swaps slots 1 & 2) and back in (switch 2 again)
    battle.choose('p1', 'move 4');
    battle.choose('p2', 'switch 2');
    battle.choose('p1', 'move 4');
    battle.choose('p2', 'switch 2');
    expect(battle.p2.active[0].species.name).toBe('Snorlax');
    expect(battle.p2.active[0].status).toBe('slp');
    expect(battle.p2.active[0].statusState.time).toBe(initialSleepStart);
  });

  it('estimates Granbull Return (102 BP) and Gen 5 variable-BP moves accurately vs @pkmn/sim', () => {
    const t1 = Teams.unpack('Granbull||leftovers|quickfeet|return,crunch,closecombat,thunderwave||85,85,85,85,85,85||M||90|');
    const t2 = Teams.unpack('Musharna||leftovers|synchronize|psychic,calmmind,moonlight,healbell||85,85,85,85,85,85||F||84|');
    const battle = new Battle({
      formatid: 'gen5ou',
      seed: [7, 11, 13, 17],
      p1: { name: 'You', team: Teams.pack(t1!) },
      p2: { name: 'AI', team: Teams.pack(t2!) },
    });
    battle.choose('p1', 'team 1');
    battle.choose('p2', 'team 1');

    const g = battle.p1.active[0];
    const m = battle.p2.active[0];
    const est = estimateGen5Damage(
      {
        species: 'Granbull',
        level: g.level,
        types: g.types,
        hp: g.hp,
        maxhp: g.maxhp,
        stats: g.storedStats,
        boosts: {},
        status: null,
        ability: 'Quick Feet',
        item: 'Leftovers',
      },
      {
        species: 'Musharna',
        level: m.level,
        types: m.types,
        hp: m.hp,
        maxhp: m.maxhp,
        stats: m.storedStats,
        boosts: {},
        status: null,
        ability: 'Synchronize',
        item: 'Leftovers',
      },
      'return',
      { weather: null, trickRoom: false }
    );

    expect(est.effectiveBasePower).toBe(102);

    const hpBefore = m.hp;
    battle.choose('p1', 'move 1'); // Return
    battle.choose('p2', 'move 2'); // Calm Mind (non-damaging)
    // Undo Leftovers 1/16 heal to measure raw hit damage (ignoring crits)
    const leftoversHeal = Math.floor(m.maxhp / 16);
    const actualHit = hpBefore - (m.hp - leftoversHeal);
    expect(actualHit).toBeGreaterThanOrEqual(est.minDamage);
    expect(actualHit).toBeLessThanOrEqual(est.maxDamage);

    // Variable BP sanity checks: Acrobatics (110 itemless vs 55 item), Gen 5 Hex (100 when statused), Technician Bullet Seed (25 * 1.5 single hit)
    const dummyMon = {
      species: 'Scizor',
      level: 80,
      types: ['Bug', 'Steel'],
      hp: 240,
      maxhp: 240,
      stats: { atk: 240, def: 180, spa: 120, spd: 160, spe: 140 },
      boosts: {},
      status: null,
      ability: 'Technician',
      item: null,
    };
    const dummyDef = {
      species: 'Tyranitar',
      level: 80,
      types: ['Rock', 'Dark'],
      hp: 290,
      maxhp: 290,
      stats: { atk: 230, def: 200, spa: 170, spd: 180, spe: 120 },
      boosts: {},
      status: 'brn' as const,
      ability: 'Sand Stream',
      item: null,
    };
    expect(estimateGen5Damage(dummyMon, dummyDef, 'acrobatics', { weather: null, trickRoom: false }).effectiveBasePower).toBe(110);
    // 55 BP with Leftovers gets Technician boost (82) on Scizor, or 55 without Technician
    expect(estimateGen5Damage({ ...dummyMon, item: 'Leftovers' }, dummyDef, 'acrobatics', { weather: null, trickRoom: false }).effectiveBasePower).toBe(82);
    expect(estimateGen5Damage({ ...dummyMon, ability: 'Swarm', item: 'Leftovers' }, dummyDef, 'acrobatics', { weather: null, trickRoom: false }).effectiveBasePower).toBe(55);
    expect(estimateGen5Damage(dummyMon, dummyDef, 'hex', { weather: null, trickRoom: false }).effectiveBasePower).toBe(100);
    // Bullet Seed is 25 BP * 1.5 Technician = 37 single-hit effectiveBasePower
    expect(estimateGen5Damage(dummyMon, dummyDef, 'bulletseed', { weather: null, trickRoom: false }).effectiveBasePower).toBe(37);
  });
});
