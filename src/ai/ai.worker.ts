import type { AIRequestPayload } from '../engine/BattleSession';
import type { AIDifficulty } from '../types/battle';
import { chooseAIMove } from './chooseAIMove';

export interface AIWorkerRequest {
  id: number;
  difficulty: AIDifficulty;
  payload: AIRequestPayload;
}

export interface AIWorkerResponse {
  id: number;
  choice: string;
}

self.onmessage = (event: MessageEvent<AIWorkerRequest>) => {
  const { id, difficulty, payload } = event.data;
  const choice = chooseAIMove(difficulty, payload);
  const response: AIWorkerResponse = { id, choice };
  self.postMessage(response);
};
