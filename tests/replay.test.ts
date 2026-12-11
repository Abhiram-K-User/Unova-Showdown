import { describe, expect, it } from 'vitest';
import {
  applyEventToVisual,
  computeReplayTurnMarkers,
  reconstructReplayStateAt,
} from '../src/store/replayUtils';
import { useBattleStore } from '../src/store/useBattleStore';
import type { AnimationEvent, VisualStageState } from '../src/types/battle';

function makeInitialVisual(): VisualStageState {
  return {
    turn: 0,
    p1Active: null,
    p2Active: null,
    p1Party: [
      { species: 'Excadrill', fainted: false, status: null, hpPercent: 100 },
      { species: 'Latios', fainted: false, status: null, hpPercent: 100 },
    ],
    p2Party: [
      { species: 'Tyranitar', fainted: false, status: null, hpPercent: 100, revealed: false },
      { species: 'Ferrothorn', fainted: false, status: null, hpPercent: 100, revealed: false },
    ],
    p1Conditions: {
      stealthRock: false,
      spikes: 0,
      toxicSpikes: 0,
      reflect: 0,
      lightScreen: 0,
      tailwind: 0,
      safeguard: 0,
      mist: 0,
    },
    p2Conditions: {
      stealthRock: false,
      spikes: 0,
      toxicSpikes: 0,
      reflect: 0,
      lightScreen: 0,
      tailwind: 0,
      safeguard: 0,
      mist: 0,
    },
    field: {
      weather: null,
      trickRoom: false,
      gravity: false,
    },
  };
}

describe('Battle Replay State Reducer & Store Lifecycle', () => {
  it('syncs party icons, reveals opponent switches, computes turn markers, and scrubs accurately', () => {
    const initial = makeInitialVisual();
    const events: AnimationEvent[] = [
      {
        type: 'SWITCH',
        side: 'p1',
        name: 'Excadrill',
        species: 'Excadrill',
        num: 530,
        level: 80,
        gender: 'M',
        shiny: false,
        types: ['Ground', 'Steel'],
        hp: 300,
        maxhp: 300,
        hpPercent: 100,
        status: null,
        isDrag: false,
        text: 'Go! Excadrill!',
      },
      {
        type: 'SWITCH',
        side: 'p2',
        name: 'Tyranitar',
        species: 'Tyranitar',
        num: 248,
        level: 80,
        gender: 'M',
        shiny: false,
        types: ['Rock', 'Dark'],
        hp: 100,
        maxhp: 100,
        hpPercent: 100,
        status: null,
        isDrag: false,
        text: 'AI sent out Tyranitar!',
      },
      { type: 'TURN', turn: 1 },
      {
        type: 'MOVE',
        side: 'p1',
        moveName: 'Earthquake',
        moveId: 'earthquake',
        moveType: 'Ground',
        category: 'Physical',
        targetSide: 'p2',
        text: 'Excadrill used Earthquake!',
      },
      {
        type: 'DAMAGE',
        side: 'p2',
        hp: 0,
        maxhp: 100,
        hpPercent: 0,
        effectiveness: 'super',
        text: "It's super effective!",
      },
      {
        type: 'FAINT',
        side: 'p2',
        name: 'Tyranitar',
        text: 'The opposing Tyranitar fainted!',
      },
      { type: 'TURN', turn: 2 },
      {
        type: 'WIN',
        winner: 'p1',
        text: 'You won the battle!',
      },
    ];

    const markers = computeReplayTurnMarkers(events);
    expect(markers).toEqual([
      { turn: 0, eventIndex: 0 },
      { turn: 1, eventIndex: 2 },
      { turn: 2, eventIndex: 6 },
    ]);

    const atStart = reconstructReplayStateAt(initial, events, 0);
    expect(atStart.visualState.turn).toBe(0);
    expect(atStart.visualState.p2Party[0].revealed).toBe(false);
    expect(atStart.battleLog).toHaveLength(0);

    const atTurn1 = reconstructReplayStateAt(initial, events, markers[1].eventIndex + 1);
    expect(atTurn1.visualState.turn).toBe(1);
    expect(atTurn1.visualState.p2Party[0].revealed).toBe(true);
    expect(atTurn1.visualState.p2Party[0].fainted).toBe(false);

    const atEnd = reconstructReplayStateAt(initial, events, events.length);
    expect(atEnd.visualState.p2Party[0].fainted).toBe(true);
    expect(atEnd.visualState.p2Party[0].hpPercent).toBe(0);
    expect(atEnd.visualState.p2Party[1].revealed).toBe(false);
    expect(atEnd.caption).toBe('You won the battle!');

    const afterStatus = applyEventToVisual(atTurn1.visualState, {
      type: 'STATUS',
      side: 'p1',
      status: 'brn',
      text: 'Excadrill was burned!',
    });
    expect(afterStatus.p1Party[0].status).toBe('brn');
  });

  it('records events during live battle and supports start/seek/step/exit replay without double-counting stats', async () => {
    const store = useBattleStore.getState();
    store.setSpeed('instant');
    store.setDifficulty('easy');
    store.setTeamPreviewEnabled(false);

    await store.startNewBattle('replay-lifecycle-test');
    expect(useBattleStore.getState().phase).toBe('waiting_player');

    await useBattleStore.getState().submitPlayerAction('move 1');
    useBattleStore.getState().forfeitBattle();

    const endedState = useBattleStore.getState();
    expect(endedState.phase).toBe('ended');
    expect(endedState.recordedEvents.length).toBeGreaterThan(2);
    expect(endedState.initialReplayVisual).not.toBeNull();

    const statsBeforeReplay = { ...endedState.careerStats.easy };
    const savedLogLen = endedState.battleLog.length;

    endedState.startReplay();
    expect(useBattleStore.getState().replay.active).toBe(true);
    useBattleStore.getState().pauseReplay();
    expect(useBattleStore.getState().replay.playing).toBe(false);

    useBattleStore.getState().setReplaySpeed(2);
    expect(useBattleStore.getState().replay.speedMultiplier).toBe(2);

    useBattleStore.getState().seekReplayToTurn(1);
    expect(useBattleStore.getState().visualState?.turn).toBe(1);

    useBattleStore.getState().stepReplayEvent(1);
    expect(useBattleStore.getState().replay.eventIndex).toBeGreaterThan(0);

    useBattleStore.getState().seekReplayToEvent(useBattleStore.getState().recordedEvents.length);
    expect(useBattleStore.getState().replay.eventIndex).toBe(useBattleStore.getState().recordedEvents.length);

    useBattleStore.getState().exitReplay();
    const afterExit = useBattleStore.getState();
    expect(afterExit.replay.active).toBe(false);
    expect(afterExit.phase).toBe('ended');
    expect(afterExit.battleLog.length).toBe(savedLogLen);
    expect(afterExit.careerStats.easy).toEqual(statsBeforeReplay);

    afterExit.returnToSetup();
  }, 15000);
});
