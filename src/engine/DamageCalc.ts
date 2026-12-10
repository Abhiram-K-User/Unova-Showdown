import type { BoostStat, StatusId, WeatherId } from '../types/battle';
import { dex5, getBoostMultiplier, getTypeEffectiveness } from './Gen5Data';

export interface CalcPokemonInput {
  species: string;
  level: number;
  types: string[];
  hp: number;
  maxhp: number;
  stats: {
    atk: number;
    def: number;
    spa: number;
    spd: number;
    spe: number;
  };
  boosts: Partial<Record<BoostStat, number>>;
  status: StatusId | null;
  ability: string | null;
  item: string | null;
  happiness?: number;
}

export interface CalcFieldInput {
  weather: WeatherId | null;
  trickRoom: boolean;
  defenderReflect?: boolean;
  defenderLightScreen?: boolean;
}

export interface DamageEstimate {
  minDamage: number;
  maxDamage: number;
  minPercent: number;
  maxPercent: number;
  avgPercent: number;
  effectiveness: number;
  isImmune: boolean;
  estimatedAccuracy: number;
  effectiveBasePower: number;
}

const TYPE_BOOST_ITEMS: Record<string, string> = {
  silkscarf: 'Normal',
  charcoal: 'Fire',
  mysticwater: 'Water',
  magnet: 'Electric',
  miracleseed: 'Grass',
  nevermeltice: 'Ice',
  blackbelt: 'Fighting',
  poisonbarb: 'Poison',
  softsand: 'Ground',
  sharpbeak: 'Flying',
  twistedspoon: 'Psychic',
  silverpowder: 'Bug',
  hardstone: 'Rock',
  spelltag: 'Ghost',
  dragonfang: 'Dragon',
  blackglasses: 'Dark',
  metalcoat: 'Steel',
  oddincense: 'Psychic',
  rockincense: 'Rock',
  roseincense: 'Grass',
  seaincense: 'Water',
  waveincense: 'Water',
};

const TYPE_GEMS: Record<string, string> = {
  normalgem: 'Normal',
  firegem: 'Fire',
  watergem: 'Water',
  electricgem: 'Electric',
  grassgem: 'Grass',
  icegem: 'Ice',
  fightinggem: 'Fighting',
  poisongem: 'Poison',
  groundgem: 'Ground',
  flyinggem: 'Flying',
  psychicgem: 'Psychic',
  buggem: 'Bug',
  rockgem: 'Rock',
  ghostgem: 'Ghost',
  dragongem: 'Dragon',
  darkgem: 'Dark',
  steelgem: 'Steel',
};

function sumPositiveBoosts(boosts: Partial<Record<BoostStat, number>>): number {
  let sum = 0;
  for (const val of Object.values(boosts)) {
    if (typeof val === 'number' && val > 0) sum += val;
  }
  return sum;
}

function getGen5VariableBasePower(
  moveId: string,
  basePowerFromDex: number,
  attacker: CalcPokemonInput,
  defender: CalcPokemonInput,
  field: CalcFieldInput,
  atkItem: string
): number {
  switch (moveId) {
    case 'return': {
      const h = attacker.happiness ?? 255;
      return Math.max(1, Math.floor((h * 10) / 25));
    }
    case 'frustration': {
      const h = attacker.happiness ?? 0;
      return Math.max(1, Math.floor(((255 - h) * 10) / 25));
    }
    case 'facade':
      return attacker.status ? 140 : 70;
    case 'acrobatics':
      return !atkItem || atkItem === 'flyinggem' ? 110 : 55;
    case 'venoshock':
      return defender.status === 'psn' || defender.status === 'tox' ? 130 : 65;
    case 'hex':
      return defender.status ? 100 : 50;
    case 'brine':
      return defender.hp * 2 <= defender.maxhp ? 130 : 65;
    case 'eruption':
    case 'waterspout':
      return Math.max(1, Math.floor((150 * attacker.hp) / Math.max(1, attacker.maxhp)));
    case 'crushgrip':
    case 'wringout':
      return Math.max(1, Math.floor((120 * defender.hp) / Math.max(1, defender.maxhp)));
    case 'gyroball': {
      const atkSpe = estimateEffectiveSpeed(attacker, field.weather);
      const defSpe = estimateEffectiveSpeed(defender, field.weather);
      return Math.max(1, Math.min(150, Math.floor((25 * defSpe) / Math.max(1, atkSpe))));
    }
    case 'electroball': {
      const atkSpe = estimateEffectiveSpeed(attacker, field.weather);
      const defSpe = Math.max(1, estimateEffectiveSpeed(defender, field.weather));
      const ratio = atkSpe / defSpe;
      if (ratio >= 4) return 150;
      if (ratio >= 3) return 120;
      if (ratio >= 2) return 80;
      if (ratio >= 1) return 60;
      return 40;
    }
    case 'grassknot':
    case 'lowkick': {
      const w = dex5.species.get(defender.species).weightkg || 50;
      return w >= 200 ? 120 : w >= 100 ? 100 : w >= 50 ? 80 : w >= 25 ? 60 : w >= 10 ? 40 : 20;
    }
    case 'heavyslam':
    case 'heatcrash': {
      const atkW = dex5.species.get(attacker.species).weightkg || 50;
      const defW = dex5.species.get(defender.species).weightkg || 50;
      const ratio = atkW / Math.max(0.1, defW);
      if (ratio >= 5) return 120;
      if (ratio >= 4) return 100;
      if (ratio >= 3) return 80;
      if (ratio >= 2) return 60;
      return 40;
    }
    case 'flail':
    case 'reversal': {
      const p = Math.floor((48 * attacker.hp) / Math.max(1, attacker.maxhp));
      if (p < 2) return 200;
      if (p < 5) return 150;
      if (p < 10) return 100;
      if (p < 17) return 80;
      if (p < 33) return 40;
      return 20;
    }
    case 'storedpower':
      return 20 + 20 * sumPositiveBoosts(attacker.boosts);
    case 'punishment':
      return Math.min(200, 60 + 20 * sumPositiveBoosts(defender.boosts));
    case 'magnitude':
      return 71;
    case 'naturepower':
      return 100;
    case 'weatherball':
      return field.weather ? 100 : 50;
    default:
      return basePowerFromDex > 0 ? basePowerFromDex : 60;
  }
}

/**
 * Estimates effective Speed in Gen 5 accounting for boosts, Paralysis (0.25x in Gen 5!),
 * Choice Scarf, Swift Swim / Chlorophyll / Sand Rush, and Tailwind.
 */
export function estimateEffectiveSpeed(
  mon: CalcPokemonInput,
  weather: WeatherId | null,
  tailwindActive = false
): number {
  let spe = mon.stats.spe * getBoostMultiplier(mon.boosts.spe || 0);
  const abId = mon.ability ? dex5.abilities.get(mon.ability).id : '';
  const itemId = mon.item ? dex5.items.get(mon.item).id : '';

  if (itemId === 'choicescarf') spe *= 1.5;
  if (itemId === 'ironball') spe *= 0.5;
  if (abId === 'swiftswim' && weather === 'RainDance') spe *= 2;
  if (abId === 'chlorophyll' && weather === 'SunnyDay') spe *= 2;
  if (abId === 'sandrush' && weather === 'Sandstorm') spe *= 2;
  if (abId === 'quickfeet' && mon.status) spe *= 1.5;
  if (tailwindActive) spe *= 2;

  // Gen 5 paralysis quarters speed (unless Quick Feet)
  if (mon.status === 'par' && abId !== 'quickfeet') {
    spe *= 0.25;
  }

  return Math.floor(spe);
}

function emptyEstimate(
  effectiveness: number,
  isImmune: boolean,
  estimatedAccuracy: number,
  effectiveBasePower = 0
): DamageEstimate {
  return {
    minDamage: 0,
    maxDamage: 0,
    minPercent: 0,
    maxPercent: 0,
    avgPercent: 0,
    effectiveness,
    isImmune,
    estimatedAccuracy,
    effectiveBasePower,
  };
}

/**
 * Estimates Gen 5 damage range (min/max/avg % HP) for a given attacker, defender, move, and field.
 * Incorporates Gen 5 variable-BP moves (Return/Frustration, Acrobatics, Weight/Speed moves, etc.),
 * STAB, Gen 5 type chart, Burn Atk halving, Weather boosts, Gems (1.5x), Choice/type items,
 * Life Orb, Eviolite, Technician, Unaware, Defeatist, Ability immunities & Multiscale.
 */
export function estimateGen5Damage(
  attacker: CalcPokemonInput,
  defender: CalcPokemonInput,
  moveIdOrName: string,
  field: CalcFieldInput
): DamageEstimate {
  const move = dex5.moves.get(moveIdOrName);
  const defaultAcc = move.accuracy === true ? 100 : move.accuracy || 100;
  if (!move.exists || move.category === 'Status') {
    return emptyEstimate(1, false, defaultAcc, 0);
  }

  const atkAb = attacker.ability ? dex5.abilities.get(attacker.ability).id : '';
  const defAb = defender.ability ? dex5.abilities.get(defender.ability).id : '';
  const atkItem = attacker.item ? dex5.items.get(attacker.item).id : '';
  const defItem = defender.item ? dex5.items.get(defender.item).id : '';
  const moldBreaker = atkAb === 'moldbreaker' || atkAb === 'teravolt' || atkAb === 'turboblaze';

  let moveType = move.type;
  let moveCategory = move.category;
  if (move.id === 'judgment' && atkItem.endsWith('plate')) {
    const plateItem = dex5.items.get(atkItem);
    if (plateItem.onPlate) moveType = plateItem.onPlate;
  } else if (move.id === 'weatherball' && field.weather) {
    moveType =
      field.weather === 'SunnyDay'
        ? 'Fire'
        : field.weather === 'RainDance'
          ? 'Water'
          : field.weather === 'Sandstorm'
            ? 'Rock'
            : 'Ice';
  } else if (move.id === 'naturepower') {
    moveType = 'Ground';
    moveCategory = 'Physical';
  }

  // Ability immunities
  if (!moldBreaker) {
    if (moveType === 'Ground' && defAb === 'levitate' && defItem !== 'ironball') {
      return emptyEstimate(0, true, 100);
    }
    if (moveType === 'Fire' && defAb === 'flashfire') {
      return emptyEstimate(0, true, 100);
    }
    if (moveType === 'Water' && (defAb === 'waterabsorb' || defAb === 'stormdrain' || defAb === 'dryskin')) {
      return emptyEstimate(0, true, 100);
    }
    if (moveType === 'Electric' && (defAb === 'voltabsorb' || defAb === 'lightningrod' || defAb === 'motordrive')) {
      return emptyEstimate(0, true, 100);
    }
    if (moveType === 'Grass' && defAb === 'sapsipper') {
      return emptyEstimate(0, true, 100);
    }
  }

  const effectiveness = getTypeEffectiveness(moveType, defender.types);
  if (effectiveness === 0) {
    return emptyEstimate(0, true, 100);
  }
  if (!moldBreaker && defAb === 'wonderguard' && effectiveness < 2) {
    return emptyEstimate(0, true, 100);
  }

  // Fixed damage moves
  if (move.id === 'seismictoss' || move.id === 'nightshade') {
    const dmg = attacker.level;
    const pct = Math.min(100, (dmg / Math.max(1, defender.maxhp)) * 100);
    return {
      minDamage: dmg,
      maxDamage: dmg,
      minPercent: pct,
      maxPercent: pct,
      avgPercent: pct,
      effectiveness: 1,
      isImmune: false,
      estimatedAccuracy: 100,
      effectiveBasePower: 0,
    };
  }

  let basePower = getGen5VariableBasePower(move.id, move.basePower, attacker, defender, field, atkItem);

  // Technician checks single-hit power BEFORE multihit multiplication
  if (atkAb === 'technician' && basePower <= 60) {
    basePower = Math.floor(basePower * 1.5);
  }

  // Base-power modifiers (Gen 5)
  if (TYPE_BOOST_ITEMS[atkItem] === moveType) {
    basePower = Math.floor(basePower * 1.2);
  } else if (atkItem.endsWith('plate')) {
    const plateItem = dex5.items.get(atkItem);
    if (plateItem.onPlate === moveType) basePower = Math.floor(basePower * 1.2);
  }
  if (TYPE_GEMS[atkItem] === moveType) {
    // Gen 5 Type Gems boost 1.5x (changed to 1.3x in Gen 6+)
    basePower = Math.floor(basePower * 1.5);
  }
  const isPhysical = moveCategory === 'Physical';
  if (atkItem === 'muscleband' && isPhysical) basePower = Math.floor(basePower * 1.1);
  if (atkItem === 'wiseglasses' && !isPhysical) basePower = Math.floor(basePower * 1.1);

  if (atkAb === 'ironfist' && move.flags?.punch) basePower = Math.floor(basePower * 1.2);
  if (atkAb === 'reckless' && (move.recoil || move.hasCrashDamage)) basePower = Math.floor(basePower * 1.2);
  if (atkAb === 'sheerforce' && (move.secondary || move.secondaries)) basePower = Math.floor(basePower * 1.3);
  if (
    atkAb === 'sandforce' &&
    field.weather === 'Sandstorm' &&
    (moveType === 'Rock' || moveType === 'Ground' || moveType === 'Steel')
  ) {
    basePower = Math.floor(basePower * 1.3);
  }
  if (
    attacker.hp <= attacker.maxhp / 3 &&
    ((atkAb === 'blaze' && moveType === 'Fire') ||
      (atkAb === 'torrent' && moveType === 'Water') ||
      (atkAb === 'overgrow' && moveType === 'Grass') ||
      (atkAb === 'swarm' && moveType === 'Bug'))
  ) {
    basePower = Math.floor(basePower * 1.5);
  }

  const effectiveBasePower = basePower;

  if (move.multihit) {
    const avgHits = Array.isArray(move.multihit) ? (atkAb === 'skilllink' ? move.multihit[1] : 3.16) : move.multihit;
    basePower = Math.round(basePower * avgHits);
  }

  const usesDefForPsyshock = move.id === 'psyshock' || move.id === 'psystrike' || move.id === 'secretsword';

  const atkBoostStage = defAb === 'unaware' && !moldBreaker ? 0 : isPhysical ? attacker.boosts.atk || 0 : attacker.boosts.spa || 0;
  const defBoostStage =
    atkAb === 'unaware' ? 0 : isPhysical || usesDefForPsyshock ? defender.boosts.def || 0 : defender.boosts.spd || 0;

  let atkStat = Math.floor(
    (isPhysical ? attacker.stats.atk : attacker.stats.spa) * getBoostMultiplier(atkBoostStage)
  );
  let defStat = Math.floor(
    (isPhysical || usesDefForPsyshock ? defender.stats.def : defender.stats.spd) * getBoostMultiplier(defBoostStage)
  );

  if (atkAb === 'hugepower' || atkAb === 'purepower') {
    if (isPhysical) atkStat = Math.floor(atkStat * 2);
  }
  if (atkAb === 'guts' && attacker.status && isPhysical) atkStat = Math.floor(atkStat * 1.5);
  if (atkAb === 'toxicboost' && (attacker.status === 'psn' || attacker.status === 'tox') && isPhysical) {
    atkStat = Math.floor(atkStat * 1.5);
  }
  if (atkAb === 'flareboost' && attacker.status === 'brn' && !isPhysical) atkStat = Math.floor(atkStat * 1.5);
  if (atkAb === 'hustle' && isPhysical) atkStat = Math.floor(atkStat * 1.5);
  if (atkAb === 'defeatist' && attacker.hp <= attacker.maxhp / 2) atkStat = Math.floor(atkStat * 0.5);
  if (atkItem === 'choiceband' && isPhysical) atkStat = Math.floor(atkStat * 1.5);
  if (atkItem === 'choicespecs' && !isPhysical) atkStat = Math.floor(atkStat * 1.5);

  const atkBaseSpecies = dex5.species.get(attacker.species).baseSpecies;
  if (atkItem === 'lightball' && atkBaseSpecies === 'Pikachu') atkStat = Math.floor(atkStat * 2);
  if (atkItem === 'thickclub' && (atkBaseSpecies === 'Cubone' || atkBaseSpecies === 'Marowak') && isPhysical) {
    atkStat = Math.floor(atkStat * 2);
  }

  // Eviolite, Marvel Scale & Sandstorm SpD Rock boost
  const defSpecies = dex5.species.get(defender.species);
  if (defItem === 'eviolite' && defSpecies.nfe) defStat = Math.floor(defStat * 1.5);
  if (!moldBreaker && defAb === 'marvelscale' && defender.status && (isPhysical || usesDefForPsyshock)) {
    defStat = Math.floor(defStat * 1.5);
  }
  if (field.weather === 'Sandstorm' && !isPhysical && !usesDefForPsyshock && defender.types.includes('Rock')) {
    defStat = Math.floor(defStat * 1.5);
  }

  let baseDamage =
    Math.floor(
      Math.floor((Math.floor((2 * attacker.level) / 5 + 2) * basePower * atkStat) / Math.max(1, defStat)) / 50
    ) + 2;

  // Weather modifier
  if (field.weather === 'RainDance') {
    if (moveType === 'Water') baseDamage = Math.floor(baseDamage * 1.5);
    if (moveType === 'Fire') baseDamage = Math.floor(baseDamage * 0.5);
  } else if (field.weather === 'SunnyDay') {
    if (moveType === 'Fire') baseDamage = Math.floor(baseDamage * 1.5);
    if (moveType === 'Water') baseDamage = Math.floor(baseDamage * 0.5);
  }

  // STAB
  const isStab = attacker.types.includes(moveType);
  if (isStab) {
    baseDamage = Math.floor(baseDamage * (atkAb === 'adaptability' ? 2 : 1.5));
  }

  // Type effectiveness
  baseDamage = Math.floor(baseDamage * effectiveness);

  // Burn halves physical damage unless Guts or Facade
  if (isPhysical && attacker.status === 'brn' && atkAb !== 'guts' && move.id !== 'facade') {
    baseDamage = Math.floor(baseDamage * 0.5);
  }

  // Screens, abilities & final items
  if (isPhysical && field.defenderReflect) baseDamage = Math.floor(baseDamage * 0.5);
  if (!isPhysical && field.defenderLightScreen) baseDamage = Math.floor(baseDamage * 0.5);
  if (!moldBreaker && defAb === 'thickfat' && (moveType === 'Fire' || moveType === 'Ice')) {
    baseDamage = Math.floor(baseDamage * 0.5);
  }
  if (!moldBreaker && (defAb === 'filter' || defAb === 'solidrock') && effectiveness >= 2) {
    baseDamage = Math.floor(baseDamage * 0.75);
  }
  if (atkAb === 'tintedlens' && effectiveness < 1) {
    baseDamage = Math.floor(baseDamage * 2);
  }
  if (atkItem === 'lifeorb') baseDamage = Math.floor(baseDamage * 1.3);
  if (atkItem === 'expertbelt' && effectiveness >= 2) baseDamage = Math.floor(baseDamage * 1.2);
  if (!moldBreaker && defAb === 'multiscale' && defender.hp >= defender.maxhp) {
    baseDamage = Math.floor(baseDamage * 0.5);
  }

  const minDamage = Math.max(1, Math.floor((baseDamage * 85) / 100));
  const maxDamage = Math.max(1, baseDamage);

  // Accuracy check
  let estAcc = defaultAcc;
  if (move.id === 'thunder' || move.id === 'hurricane') {
    if (field.weather === 'RainDance') estAcc = 100;
    else if (field.weather === 'SunnyDay') estAcc = 50;
  }
  if (move.id === 'blizzard' && field.weather === 'Hail') estAcc = 100;
  if (atkAb === 'noguard' || defAb === 'noguard') estAcc = 100;
  if (atkAb === 'compoundeyes') estAcc = Math.min(100, estAcc * 1.3);
  if (atkAb === 'hustle' && isPhysical) estAcc *= 0.8;

  const maxHp = Math.max(1, defender.maxhp);
  const minPercent = Math.min(100, (minDamage / maxHp) * 100);
  const maxPercent = Math.min(100, (maxDamage / maxHp) * 100);
  const avgPercent = (minPercent + maxPercent) / 2;

  return {
    minDamage,
    maxDamage,
    minPercent,
    maxPercent,
    avgPercent,
    effectiveness,
    isImmune: false,
    estimatedAccuracy: estAcc,
    effectiveBasePower,
  };
}
