import { describe, expect, it } from 'vitest';
import { BattleSession } from '../src/engine/BattleSession';
import { useBattleStore } from '../src/store/useBattleStore';
import { buildFairMatchupForCustomTeam, importShowdownGen5Team } from '../src/teamgen/TeamImporter';

const VALID_GEN5_PASTE = `Tyranitar @ Leftovers
Ability: Sand Stream
EVs: 252 HP / 4 Atk / 252 SpD
Careful Nature
- Stealth Rock
- Crunch
- Pursuit
- Stone Edge

Landorus-Therian @ Choice Scarf
Ability: Intimidate
EVs: 4 HP / 252 Atk / 252 Spe
Naive Nature
- Earthquake
- Stone Edge
- U-turn
- Superpower

Keldeo @ Choice Specs
Ability: Justified
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Hydro Pump
- Secret Sword
- Surf
- Icy Wind`;

describe('TeamImporter, Illusion & MasterAI Inference Tests', () => {
  it('parses valid Gen 5 Showdown team pastes and rejects Gen 6+ or Species Clause violations', () => {
    const valid = importShowdownGen5Team(VALID_GEN5_PASTE);
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.team).toHaveLength(3);
      expect(valid.team[0].species).toBe('Tyranitar');
      expect(valid.team[1].species).toBe('Landorus-Therian');
      expect(valid.team[2].moves).toContain('Secret Sword');
    }

    const gen6 = importShowdownGen5Team(`Greninja @ Life Orb\nAbility: Protean\n- Surf`);
    expect(gen6.ok).toBe(false);
    if (!gen6.ok) {
      expect(gen6.error).toMatch(/Generation V/i);
    }

    const dupe = importShowdownGen5Team(
      `Tyranitar @ Leftovers\n- Crunch\n\nTyranitar @ Choice Band\n- Stone Edge`
    );
    expect(dupe.ok).toBe(false);
    if (!dupe.ok) {
      expect(dupe.error).toMatch(/Species Clause/i);
    }

    const empty = importShowdownGen5Team('   ');
    expect(empty.ok).toBe(false);
  });

  it('builds a balanced Gen 5 AI matchup around an imported custom team', () => {
    const parsed = importShowdownGen5Team(VALID_GEN5_PASTE);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const matchup = buildFairMatchupForCustomTeam(parsed.team, 'custom-test-seed');
    expect(matchup.p1Team).toHaveLength(3);
    expect(matchup.p2Team).toHaveLength(3);
    expect(matchup.seed).toBe('custom-test-seed');
    expect(matchup.fairness.p2Power).toBeGreaterThan(0);
  });

  it('disguises Illusion Zoroark visually and hides unrevealed P1 moves from fairLookaheadSnapshot', () => {
    const p1Parsed = importShowdownGen5Team(`Lucario @ Life Orb
Ability: Justified
EVs: 252 Atk / 4 SpD / 252 Spe
Jolly Nature
- Close Combat
- Extreme Speed
- Crunch
- Swords Dance`);

    const p2Parsed = importShowdownGen5Team(`Zoroark @ Focus Sash
Ability: Illusion
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Night Daze
- Focus Blast
- Flamethrower
- Nasty Plot

Volcarona @ Leftovers
Ability: Flame Body
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Quiver Dance
- Fiery Dance
- Bug Buzz
- Giga Drain`);

    expect(p1Parsed.ok && p2Parsed.ok).toBe(true);
    if (!p1Parsed.ok || !p2Parsed.ok) return;

    const session = new BattleSession({
      p1Team: p1Parsed.team,
      p2Team: p2Parsed.team,
      teamPreview: false,
      customTeamMode: true,
      seed: 'illusion-check-1',
    });

    session.consumeNewEvents();
    const visual = session.getVisualSnapshot();

    // Zoroark is leading in slot 1 disguised as last party member Volcarona
    expect(visual.p2Active?.species).toBe('Volcarona');
    const hiddenRevealed = session.getOpponentIntel().find((o) => o.species === 'Zoroark');
    expect(hiddenRevealed?.revealed).toBe(false);

    // MasterAI snapshot must NOT expose unrevealed Lucario moves like Close Combat / Swords Dance yet
    const aiPayload = session.getAIRequestPayload(true);
    const p1SnapMoves = (aiPayload.fairLookaheadSnapshot?.sides?.[0]?.pokemon?.[0]?.moveSlots || []) as Array<{
      id: string;
    }>;
    const moveIds = p1SnapMoves.map((m) => m.id);
    expect(moveIds.length).toBeGreaterThan(0);
    expect(moveIds).not.toContain('swordsdance');
    expect(moveIds).not.toContain('extremespeed');
  });

  it('tracks movingCamera toggle, career stats, and custom team store launch cleanly', async () => {
    const parsed = importShowdownGen5Team(VALID_GEN5_PASTE);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const store = useBattleStore.getState();
    store.setSpeed('instant');
    store.setDifficulty('hard');
    store.setTeamPreviewEnabled(false);
    store.setMovingCamera(false);
    expect(useBattleStore.getState().movingCamera).toBe(false);
    store.setMovingCamera(true);
    expect(useBattleStore.getState().movingCamera).toBe(true);

    const beforeLosses = useBattleStore.getState().careerStats.hard.losses;
    await useBattleStore.getState().startCustomTeamBattle(parsed.team, 'store-custom-seed');

    expect(useBattleStore.getState().phase).toBe('waiting_player');
    expect(useBattleStore.getState().playerTeam).toHaveLength(3);

    useBattleStore.getState().forfeitBattle();
    expect(useBattleStore.getState().phase).toBe('ended');
    expect(useBattleStore.getState().winner).toBe('p2');
    expect(useBattleStore.getState().careerStats.hard.losses).toBe(beforeLosses + 1);

    useBattleStore.getState().returnToSetup();
    expect(useBattleStore.getState().phase).toBe('setup');
  });
});
