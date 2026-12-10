import type { AIRequestPayload } from '../engine/BattleSession';
import type { AIDifficulty } from '../types/battle';
import type { AIWorkerRequest, AIWorkerResponse } from './ai.worker';
import { chooseAIMove } from './chooseAIMove';

interface PendingItem {
  difficulty: AIDifficulty;
  payload: AIRequestPayload;
  resolve: (choice: string) => void;
}

class AIClient {
  private worker: Worker | null = null;
  private reqId = 0;
  private pending = new Map<number, PendingItem>();

  private ensureWorker(): Worker | null {
    if (typeof Worker === 'undefined') return null;
    if (!this.worker) {
      this.worker = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (event: MessageEvent<AIWorkerResponse>) => {
        const { id, choice } = event.data;
        const item = this.pending.get(id);
        if (item) {
          this.pending.delete(id);
          item.resolve(choice);
        }
      };
      this.worker.onerror = () => {
        for (const [, item] of this.pending) {
          try {
            item.resolve(chooseAIMove(item.difficulty === 'master' ? 'hard' : item.difficulty, item.payload));
          } catch {
            item.resolve('default');
          }
        }
        this.pending.clear();
        this.worker?.terminate();
        this.worker = null;
      };
    }
    return this.worker;
  }

  public async getChoice(difficulty: AIDifficulty, payload: AIRequestPayload): Promise<string> {
    if (difficulty !== 'master') {
      return chooseAIMove(difficulty, payload);
    }

    const worker = this.ensureWorker();
    if (!worker) {
      return chooseAIMove(difficulty, payload);
    }

    const id = ++this.reqId;
    return new Promise<string>((resolve) => {
      this.pending.set(id, { difficulty, payload, resolve });
      const req: AIWorkerRequest = { id, difficulty, payload };
      try {
        worker.postMessage(req);
      } catch {
        this.pending.delete(id);
        resolve(chooseAIMove('hard', payload));
      }
    });
  }
}

export const aiClient = new AIClient();
