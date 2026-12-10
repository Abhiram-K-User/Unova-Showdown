import type { PokemonSet } from '@pkmn/sim';
import { dex5, GEN5_TYPES, getTypeEffectiveness } from '../engine/Gen5Data';

const UBER_IDS = new Set([
  'mewtwo',
  'lugia',
  'hooh',
  'kyogre',
  'groudon',
  'rayquaza',
  'deoxys',
  'deoxysattack',
  'deoxysspeed',
  'deoxysdefense',
  'dialga',
  'palkia',
  'giratina',
  'giratinaorigin',
  'darkrai',
  'shayminsky',
  'arceus',
  'reshiram',
  'zekrom',
  'kyuremwhite',
  'kyuremblack',
  'genesect',
  'excadrill',
  'blaziken',
  'thundurus',
  'tornadustherian',
  'landorus',
  'manaphy',
]);

const HIGH_VALUE_ABILITIES = new Set([
  'drizzle',
  'drought',
  'sandstream',
  'snowwarning',
  'speedboost',
  'multiscale',
  'magicbounce',
  'magicguard',
  'technician',
  'regenerator',
  'prankster',
  'intimidate',
  'levitate',
  'adaptability',
  'moxie',
  'tintedlens',
  'hugepower',
  'purepower',
  'wonderguard',
  'shadowtag',
]);

const HIGH_VALUE_ITEMS = new Set([
  'choiceband',
  'choicespecs',
  'choicescarf',
  'lifeorb',
  'leftovers',
  'eviolite',
  'focussash',
  'toxicorb',
  'flameorb',
  'souldew',
  'lightball',
]);

function calcStat(base: number, iv: number, ev: number, level: number, isHP: boolean, natureMult = 1): number {
  if (isHP) {
    if (base === 1) return 1; // Shedinja
    return Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100) + level + 10;
  }
  const raw = Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100) + 5;
  return Math.floor(raw * natureMult);
}

export function isUberOrRestricted(speciesName: string): boolean {
  const sp = dex5.species.get(speciesName);
  return UBER_IDS.has(sp.id);
}

export function scorePokemonSet(set: PokemonSet): number {
  const sp = dex5.species.get(set.species || set.name);
  if (!sp.exists) return 500;

  const level = set.level || 80;
  const ivs = set.ivs || { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
  const evs = set.evs || { hp: 85, atk: 85, def: 85, spa: 85, spd: 85, spe: 85 };

  const hp = calcStat(sp.baseStats.hp, ivs.hp ?? 31, evs.hp ?? 85, level, true);
  const atk = calcStat(sp.baseStats.atk, ivs.atk ?? 31, evs.atk ?? 85, level, false);
  const def = calcStat(sp.baseStats.def, ivs.def ?? 31, evs.def ?? 85, level, false);
  const spa = calcStat(sp.baseStats.spa, ivs.spa ?? 31, evs.spa ?? 85, level, false);
  const spd = calcStat(sp.baseStats.spd, ivs.spd ?? 31, evs.spd ?? 85, level, false);
  const spe = calcStat(sp.baseStats.spe, ivs.spe ?? 31, evs.spe ?? 85, level, false);

  // Effective stat score weights the higher offensive stat more heavily than unused offense
  const mainOffense = Math.max(atk, spa);
  const offOffense = Math.min(atk, spa);
  const bulk = Math.sqrt(hp * ((def + spd) / 2));
  let score = bulk * 1.45 + mainOffense * 1.25 + offOffense * 0.25 + spe * 1.05;

  // Move quality contribution
  let attackingMoves = 0;
  let hasSetupOrUtility = false;
  for (const mName of set.moves) {
    const m = dex5.moves.get(mName);
    if (!m.exists) continue;
    if (m.category === 'Status') {
      hasSetupOrUtility = true;
      score += 18;
    } else {
      attackingMoves++;
      const stab = sp.types.includes(m.type) ? 1.25 : 1;
      const bp = m.basePower || 65;
      score += (bp * stab) / 5.5;
      if (m.priority > 0) score += 16;
    }
  }
  if (attackingMoves === 0) score -= 120;
  if (hasSetupOrUtility) score += 10;

  // Ability & Item synergy
  const abId = dex5.abilities.get(set.ability).id;
  if (HIGH_VALUE_ABILITIES.has(abId)) score += 32;

  const itemId = dex5.items.get(set.item).id;
  if (HIGH_VALUE_ITEMS.has(itemId)) score += 26;

  // Slight bonus for elite base stat totals / typing quality
  const bst = sp.bst;
  if (bst >= 660) score += 45;
  else if (bst >= 580) score += 22;

  return Math.round(score);
}

export function evaluateTeamWeaknesses(team: PokemonSet[]): {
  maxSharedWeakness: number;
  maxShared4xWeakness: number;
  hasPhysical: boolean;
  hasSpecial: boolean;
} {
  const weakCounts: Record<string, number> = {};
  const quadWeakCounts: Record<string, number> = {};
  let hasPhysical = false;
  let hasSpecial = false;

  for (const set of team) {
    const sp = dex5.species.get(set.species || set.name);
    if (!sp.exists) continue;
    for (const type of GEN5_TYPES) {
      const mult = getTypeEffectiveness(type, sp.types);
      if (mult >= 2) weakCounts[type] = (weakCounts[type] || 0) + 1;
      if (mult >= 4) quadWeakCounts[type] = (quadWeakCounts[type] || 0) + 1;
    }
    for (const mName of set.moves) {
      const m = dex5.moves.get(mName);
      if (m.category === 'Physical') hasPhysical = true;
      if (m.category === 'Special') hasSpecial = true;
    }
  }

  return {
    maxSharedWeakness: Math.max(0, ...Object.values(weakCounts)),
    maxShared4xWeakness: Math.max(0, ...Object.values(quadWeakCounts)),
    hasPhysical,
    hasSpecial,
  };
}

export function countShedinjaAnswers(team: PokemonSet[]): number {
  let answers = 0;
  const shedinjaWeakTypes = new Set(['Fire', 'Flying', 'Rock', 'Ghost', 'Dark']);
  const hazardOrStatus = new Set(['stealthrock', 'toxic', 'willowisp', 'sandstorm', 'hail', 'leechseed', 'confuseray']);

  for (const set of team) {
    const abId = dex5.abilities.get(set.ability).id;
    if (abId === 'sandstream' || abId === 'snowwarning' || abId === 'roughskin' || abId === 'ironbarbs') {
      answers++;
      continue;
    }
    let monCanHit = false;
    for (const mName of set.moves) {
      const m = dex5.moves.get(mName);
      if (!m.exists) continue;
      if (m.category !== 'Status' && shedinjaWeakTypes.has(m.type)) {
        monCanHit = true;
        break;
      }
      if (hazardOrStatus.has(m.id)) {
        monCanHit = true;
        break;
      }
    }
    if (monCanHit) answers++;
  }
  return answers;
}

export function scoreTeam(team: PokemonSet[]): {
  totalPower: number;
  uberCount: number;
  maxSharedWeakness: number;
  maxShared4xWeakness: number;
  hasPhysical: boolean;
  hasSpecial: boolean;
} {
  let totalPower = 0;
  let uberCount = 0;
  for (const set of team) {
    totalPower += scorePokemonSet(set);
    if (isUberOrRestricted(set.species || set.name)) uberCount++;
  }
  const weak = evaluateTeamWeaknesses(team);
  return {
    totalPower,
    uberCount,
    ...weak,
  };
}
