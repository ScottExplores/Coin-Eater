import { WebSocket } from "ws";
import { storage } from "./storage";

interface QueuedPlayer {
  ws: WebSocket;
  walletAddress: string;
  tokenId: string;
  amount: string;
  joinedAt: number;
}

interface MatchmakingConfig {
  minPlayers: number;
  maxPlayers: number;
  matchmakingTimeoutMs: number;
  checkIntervalMs: number;
}

const DEFAULT_CONFIG: MatchmakingConfig = {
  minPlayers: 2,
  maxPlayers: 8,
  matchmakingTimeoutMs: 60000,
  checkIntervalMs: 3000,
};

type MatchmakingMessage =
  | { type: 'queue_joined'; position: number; queueSize: number }
  | { type: 'queue_update'; position: number; queueSize: number }
  | { type: 'match_found'; roundId: string; players: string[] }
  | { type: 'queue_left' }
  | { type: 'queue_timeout' }
  | { type: 'queue_error'; message: string };

class MatchmakingQueue {
  private queue: Map<string, QueuedPlayer> = new Map();
  private config: MatchmakingConfig;
  private checkInterval: NodeJS.Timeout | null = null;
  private isProcessing: boolean = false;

  constructor(config: Partial<MatchmakingConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.startMatchmakingLoop();
  }

  private send(ws: WebSocket, message: MatchmakingMessage) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  private broadcastQueueUpdate() {
    let position = 1;
    const queueSize = this.queue.size;
    this.queue.forEach((player) => {
      this.send(player.ws, { 
        type: 'queue_update', 
        position, 
        queueSize 
      });
      position++;
    });
  }

  async joinQueue(ws: WebSocket, walletAddress: string, tokenId: string, amount: string): Promise<boolean> {
    if (this.queue.has(walletAddress)) {
      this.send(ws, { type: 'queue_error', message: 'Already in queue' });
      return false;
    }

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      this.send(ws, { type: 'queue_error', message: 'Invalid stake amount' });
      return false;
    }

    const queuedPlayer: QueuedPlayer = {
      ws,
      walletAddress,
      tokenId,
      amount,
      joinedAt: Date.now(),
    };

    this.queue.set(walletAddress, queuedPlayer);
    const position = this.queue.size;

    this.send(ws, { 
      type: 'queue_joined', 
      position, 
      queueSize: this.queue.size 
    });

    this.broadcastQueueUpdate();

    if (this.queue.size >= this.config.maxPlayers) {
      await this.createMatch();
    }

    return true;
  }

  leaveQueue(walletAddress: string) {
    const player = this.queue.get(walletAddress);
    if (player) {
      this.send(player.ws, { type: 'queue_left' });
      this.queue.delete(walletAddress);
      this.broadcastQueueUpdate();
    }
  }

  removePlayer(walletAddress: string) {
    this.queue.delete(walletAddress);
    this.broadcastQueueUpdate();
  }

  getQueueStatus(): { queueSize: number; players: string[] } {
    return {
      queueSize: this.queue.size,
      players: Array.from(this.queue.keys()),
    };
  }

  private async createMatch(): Promise<string | null> {
    if (this.isProcessing) return null;
    if (this.queue.size < this.config.minPlayers) return null;

    this.isProcessing = true;

    try {
      const playersToMatch = Array.from(this.queue.values()).slice(0, this.config.maxPlayers);
      
      if (playersToMatch.length < this.config.minPlayers) {
        return null;
      }

      const round = await storage.createRound();
      const roundId = round.id;

      const successfulPlayers: QueuedPlayer[] = [];
      const playerAddresses: string[] = [];

      for (let i = 0; i < playersToMatch.length; i++) {
        const player = playersToMatch[i];
        try {
          await storage.createStake({
            roundId,
            walletAddress: player.walletAddress,
            tokenId: player.tokenId,
            amount: player.amount,
            initialMass: Math.max(50, Math.floor(parseFloat(player.amount) * 10)),
            isEliminated: false,
            eliminatedBy: null,
          });
          successfulPlayers.push(player);
          playerAddresses.push(player.walletAddress);
        } catch (error) {
          console.error(`Failed to create stake for ${player.walletAddress}:`, error);
          this.send(player.ws, { type: 'queue_error', message: 'Failed to create stake' });
          this.queue.delete(player.walletAddress);
        }
      }

      if (successfulPlayers.length < this.config.minPlayers) {
        console.log(`Match cancelled: only ${successfulPlayers.length} successful stakes`);
        return null;
      }

      for (let i = 0; i < successfulPlayers.length; i++) {
        const player = successfulPlayers[i];
        this.send(player.ws, { 
          type: 'match_found', 
          roundId, 
          players: playerAddresses 
        });
        this.queue.delete(player.walletAddress);
      }

      this.broadcastQueueUpdate();

      console.log(`Match created: Round ${roundId} with ${successfulPlayers.length} players`);
      return roundId;
    } finally {
      this.isProcessing = false;
    }
  }

  private startMatchmakingLoop() {
    if (this.checkInterval) return;

    this.checkInterval = setInterval(async () => {
      const now = Date.now();

      const entries = Array.from(this.queue.entries());
      for (let i = 0; i < entries.length; i++) {
        const [walletAddress, player] = entries[i];
        if (now - player.joinedAt > this.config.matchmakingTimeoutMs) {
          this.send(player.ws, { type: 'queue_timeout' });
          this.queue.delete(walletAddress);
        }
      }

      if (this.queue.size >= this.config.minPlayers) {
        await this.createMatch();
      }
    }, this.config.checkIntervalMs);
  }

  stopMatchmakingLoop() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }

  handleDisconnect(walletAddress: string) {
    this.removePlayer(walletAddress);
  }
}

export const matchmakingQueue = new MatchmakingQueue();
