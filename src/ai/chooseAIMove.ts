import type { AIRequestPayload } from '../engine/BattleSession';
import type { AIDifficulty } from '../types/battle';
import { chooseEasyAIMove } from './EasyAI';
import { chooseHardAIMove } from './HardAI';
import { chooseMasterAIMove } from './MasterAI';
import { chooseNormalAIMove } from './NormalAI';

export function chooseAIMove(difficulty: AIDifficulty, payload: AIRequestPayload): string {
  switch (difficulty) {
    case 'easy':
      return chooseEasyAIMove(payload);
    case 'normal':
      return chooseNormalAIMove(payload);
    case 'hard':
      return chooseHardAIMove(payload);
    case 'master':
      return chooseMasterAIMove(payload);
    default:
      return chooseNormalAIMove(payload);
  }
}
