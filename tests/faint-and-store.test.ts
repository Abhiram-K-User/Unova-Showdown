import { describe, expect, it } from 'vitest';
import { chooseAIMove } from '../src/ai/chooseAIMove';
import { BattleSession } from '../src/engine/BattleSession';
import { resolveMoveVfx } from '../src/graphics/VfxRegistry';
import { useBattleStore } from '../src/store/useBattleStore';
import { generateFairGen5Matchup } from '../src/teamgen/FairTeamGenerator';

describe('Faint, Forced Switch & Store Lifecycle Fuzz Tests', () => {
  it('handles 25 full games with team preview, faints, and MasterAI lookahead without throwing', () => {
    for (let g = 0; g < 25; g++) {
      const m = generateFairGen5Matchup(`fuzz-faint-${g}`);
      const s = new BattleSession({ p1Team: m.p1Team, p2Team: m.p2Team, teamPreview: true });
      s.submitPlayerChoice('team 123456');
      s.submitAIChoice(chooseAIMove('master', s.getAIRequestPayload(false)));
      s.consumeNewEvents();

      let guard = 0;
      while (!s.isEnded() && guard < 200) {
        guard++;
        const cs = s.getPlayerChoiceState();
        s.getPlayerTeam();
        s.getOpponentIntel();
        s.getVisualSnapshot();

        if (s.needsPlayerInput()) {
          if (cs.mustSwitch) {
            const slot = cs.canSwitchSlots[0];
            expect(slot).toBeDefined();
            expect(s.submitPlayerChoice(`switch ${slot}`)).toBe(true);
          } else {
            const mvIdx = cs.moves.findIndex((mv) => !mv.disabled && mv.pp > 0);
            const choice = mvIdx >= 0 ? `move ${mvIdx + 1}` : 'move 1';
            expect(s.submitPlayerChoice(choice)).toBe(true);
          }
        }
        if (s.needsAIInput()) {
          const payload = s.getAIRequestPayload(true);
          const aiChoice = chooseAIMove('master', payload);
          expect(s.submitAIChoice(aiChoice)).toBe(true);
        }
        s.consumeNewEvents();
      }
    }
  }, 30000);

  it('drives useBattleStore through a full battle including player faint & forced switch', async () => {
    const store = useBattleStore.getState();
    store.setSpeed('instant');
    store.setDifficulty('master');
    store.setTeamPreviewEnabled(true);

    await store.startNewBattle('store-faint-test-1');
    expect(useBattleStore.getState().phase).toBe('teampreview');

    await useBattleStore.getState().submitTeamPreviewLead(1);

    let turns = 0;
    let sawForceSwitch = false;
    while (useBattleStore.getState().phase !== 'ended' && turns < 150) {
      turns++;
      const cur = useBattleStore.getState();
      if (cur.phase === 'force_switch') {
        sawForceSwitch = true;
        const slot = cur.choiceState.canSwitchSlots[0];
        expect(slot).toBeDefined();
        await cur.submitPlayerAction(`switch ${slot}`);
      } else if (cur.phase === 'waiting_player') {
        const mvIdx = cur.choiceState.moves.findIndex((m) => !m.disabled && m.pp > 0);
        if (mvIdx >= 0) {
          await cur.submitPlayerAction(`move ${mvIdx + 1}`);
        } else if (cur.choiceState.canSwitchSlots.length > 0) {
          await cur.submitPlayerAction(`switch ${cur.choiceState.canSwitchSlots[0]}`);
        } else {
          await cur.submitPlayerAction('move 1');
        }
      }
    }

    expect(useBattleStore.getState().phase).toBe('ended');
    expect(sawForceSwitch || useBattleStore.getState().winner === 'p1').toBe(true);
  }, 20000);

  it('never softlocks on Outrage (lockedmove) across BattleSession, MasterAI, and useBattleStore', async () => {
    // 1. Direct BattleSession + MasterAI lookahead check with Outrage in slot 3
    const p1Team = [
      {
        name: 'Haxorus',
        species: 'Haxorus',
        item: 'Lum Berry',
        ability: 'Mold Breaker',
        moves: ['Dragon Dance', 'Earthquake', 'Outrage', 'Brick Break'],
        nature: 'Adamant',
        evs: { hp: 4, atk: 252, def: 0, spa: 0, spd: 0, spe: 252 },
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        level: 80,
      },
      {
        name: 'Jirachi',
        species: 'Jirachi',
        item: 'Leftovers',
        ability: 'Serene Grace',
        moves: ['Iron Head', 'Body Slam', 'Wish', 'Protect'],
        nature: 'Careful',
        evs: { hp: 252, atk: 0, def: 0, spa: 0, spd: 224, spe: 32 },
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        level: 80,
      },
    ];
    const p2Team = [
      {
        name: 'Skarmory',
        species: 'Skarmory',
        item: 'Leftovers',
        ability: 'Sturdy',
        moves: ['Roost', 'Whirlwind', 'Spikes', 'Brave Bird'],
        nature: 'Impish',
        evs: { hp: 252, atk: 0, def: 232, spa: 0, spd: 0, spe: 24 },
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        level: 80,
      },
      {
        name: 'Slowbro',
        species: 'Slowbro',
        item: 'Leftovers',
        ability: 'Regenerator',
        moves: ['Scald', 'Psychic', 'Slack Off', 'Thunder Wave'],
        nature: 'Bold',
        evs: { hp: 252, atk: 0, def: 252, spa: 0, spd: 4, spe: 0 },
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        level: 80,
      },
    ];

    const session = new BattleSession({ p1Team, p2Team, teamPreview: false });
    session.consumeNewEvents();

    // Reduce Outrage starting PP to 1 to ensure even last-PP Outrage stays clickable during lock
    session.battle.p1.active[0]!.moveSlots[2]!.pp = 1;

    // Turn 1: choose Outrage (slot 3)
    expect(session.submitPlayerChoice('move 3')).toBe(true);
    session.submitAIChoice(chooseAIMove('master', session.getAIRequestPayload(true)));
    session.consumeNewEvents();

    // Turn 2 (while locked in Outrage): must stay selectable with pp >= 1 and trapped = true
    if (!session.isEnded() && session.needsPlayerInput()) {
      const cs2 = session.getPlayerChoiceState();
      if (!cs2.mustSwitch) {
        expect(cs2.trapped).toBe(true);
        expect(cs2.moves.length).toBe(1);
        expect(cs2.moves[0]!.id).toBe('outrage');
        expect(cs2.moves[0]!.disabled).toBe(false);
        expect(cs2.moves[0]!.pp).toBeGreaterThanOrEqual(1);
        expect(session.submitPlayerChoice('move 1')).toBe(true);
        if (session.needsAIInput()) {
          session.submitAIChoice(chooseAIMove('master', session.getAIRequestPayload(true)));
        }
        session.consumeNewEvents();
      }
    }

    // 2. Full store flow with custom team using Outrage on Turn 1 -> locked Turn 2 -> end of lock
    const store = useBattleStore.getState();
    store.setSpeed('instant');
    store.setDifficulty('master');
    store.setTeamPreviewEnabled(false);

    await store.startCustomTeamBattle(p1Team, 'outrage-store-test');
    expect(useBattleStore.getState().phase).toBe('waiting_player');

    const firstOutrageIdx = useBattleStore
      .getState()
      .choiceState.moves.findIndex((m) => m.id === 'outrage');
    expect(firstOutrageIdx).toBe(2);

    await useBattleStore.getState().submitPlayerAction(`move ${firstOutrageIdx + 1}`);

    const afterTurn1 = useBattleStore.getState();
    if (afterTurn1.phase === 'waiting_player') {
      expect(afterTurn1.choiceState.trapped).toBe(true);
      expect(afterTurn1.choiceState.moves.length).toBe(1);
      expect(afterTurn1.choiceState.moves[0]!.id).toBe('outrage');
      expect(afterTurn1.choiceState.moves[0]!.disabled).toBe(false);
      expect(afterTurn1.choiceState.moves[0]!.pp).toBeGreaterThanOrEqual(1);

      // Must advance cleanly on Turn 2 & Turn 3 without freezing
      await afterTurn1.submitPlayerAction('move 1');
      const afterTurn2 = useBattleStore.getState();
      if (afterTurn2.phase === 'waiting_player') {
        const nextMv = afterTurn2.choiceState.moves.findIndex((m) => !m.disabled && m.pp > 0);
        expect(nextMv).toBeGreaterThanOrEqual(0);
        await afterTurn2.submitPlayerAction(`move ${nextMv + 1}`);
      }
    }

    expect(['waiting_player', 'force_switch', 'ended']).toContain(useBattleStore.getState().phase);
  }, 15000);

  it('activates stage spotlight dimming during signature moves and resets cleanly after turn completion', async () => {
    expect(resolveMoveVfx('blueflare', 'Fire', 'Special').variant).toBe('stream');

    const p1Team = [
      {
        name: 'Reshiram',
        species: 'Reshiram',
        item: 'Focus Sash',
        ability: 'Turboblaze',
        moves: ['Blue Flare', 'Draco Meteor', 'Focus Blast', 'Roost'],
        nature: 'Timid',
        evs: { hp: 4, atk: 0, def: 0, spa: 252, spd: 0, spe: 252 },
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        level: 75,
      },
      {
        name: 'Zekrom',
        species: 'Zekrom',
        item: 'Leftovers',
        ability: 'Teravolt',
        moves: ['Bolt Strike', 'Outrage', 'Roost', 'Substitute'],
        nature: 'Jolly',
        evs: { hp: 4, atk: 252, def: 0, spd: 0, spe: 252 },
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        level: 75,
      },
    ];

    const store = useBattleStore.getState();
    store.setSpeed('fast');
    store.setDifficulty('easy');
    store.setTeamPreviewEnabled(false);

    await store.startCustomTeamBattle(p1Team, 'vfx-stage-dim-test');
    expect(useBattleStore.getState().phase).toBe('waiting_player');

    let sawDramaticDim = false;
    const unsub = useBattleStore.subscribe((state) => {
      if (state.stageEffect.stageDim && state.stageEffect.stageDim.opacity >= 0.45) {
        sawDramaticDim = true;
      }
    });

    await useBattleStore.getState().submitPlayerAction('move 1');
    unsub();

    expect(sawDramaticDim).toBe(true);
    expect(useBattleStore.getState().stageEffect.stageDim).toBeUndefined();
    expect(useBattleStore.getState().stageEffect.cameraFocus).toBe('neutral');
  }, 20000);
});
