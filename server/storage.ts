import { randomUUID } from "crypto";
import { type GameRound, type Stake, type InsertGameRound, type InsertStake } from "@shared/schema";

export interface IStorage {
  // Round operations
  createRound(): Promise<GameRound>;
  getRound(id: string): Promise<GameRound | undefined>;
  getCurrentRound(): Promise<GameRound | undefined>;
  updateRound(id: string, updates: Partial<GameRound>): Promise<GameRound>;
  endRound(id: string, winnerId: string): Promise<GameRound>;

  // Stake operations
  createStake(stake: Omit<Stake, "id">): Promise<Stake>;
  getStake(id: string): Promise<Stake | undefined>;
  getStakesByRound(roundId: string): Promise<Stake[]>;
  eliminatePlayer(stakeId: string, eliminatedBy: string): Promise<Stake>;
}

export class MemStorage implements IStorage {
  private rounds: Map<string, GameRound>;
  private stakes: Map<string, Stake>;

  constructor() {
    this.rounds = new Map();
    this.stakes = new Map();
  }

  async createRound(): Promise<GameRound> {
    const id = randomUUID();
    const round: GameRound = {
      id,
      status: "waiting",
      totalPot: "0",
      winnerId: null,
      startedAt: null,
      endedAt: null,
    };
    this.rounds.set(id, round);
    return round;
  }

  async getRound(id: string): Promise<GameRound | undefined> {
    return this.rounds.get(id);
  }

  async getCurrentRound(): Promise<GameRound | undefined> {
    const rounds = Array.from(this.rounds.values());
    const activeRound = rounds.find((r) => r.status === "active");
    if (activeRound) return activeRound;
    
    const waitingRound = rounds.find((r) => r.status === "waiting");
    if (waitingRound) return waitingRound;
    
    return this.createRound();
  }

  async updateRound(id: string, updates: Partial<GameRound>): Promise<GameRound> {
    const round = this.rounds.get(id);
    if (!round) throw new Error("Round not found");
    
    const updated = { ...round, ...updates };
    this.rounds.set(id, updated);
    return updated;
  }

  async endRound(id: string, winnerId: string): Promise<GameRound> {
    const round = this.rounds.get(id);
    if (!round) throw new Error("Round not found");
    
    const updated: GameRound = {
      ...round,
      status: "completed",
      winnerId,
      endedAt: new Date(),
    };
    this.rounds.set(id, updated);
    return updated;
  }

  async createStake(stakeData: Omit<Stake, "id">): Promise<Stake> {
    const id = randomUUID();
    const stake: Stake = { ...stakeData, id };
    this.stakes.set(id, stake);

    // Update round total pot
    const round = this.rounds.get(stakeData.roundId);
    if (round) {
      const currentPot = parseFloat(round.totalPot) || 0;
      const newAmount = parseFloat(stakeData.amount) || 0;
      round.totalPot = (currentPot + newAmount).toString();
      this.rounds.set(round.id, round);
    }

    return stake;
  }

  async getStake(id: string): Promise<Stake | undefined> {
    return this.stakes.get(id);
  }

  async getStakesByRound(roundId: string): Promise<Stake[]> {
    return Array.from(this.stakes.values()).filter(
      (stake) => stake.roundId === roundId
    );
  }

  async eliminatePlayer(stakeId: string, eliminatedBy: string): Promise<Stake> {
    const stake = this.stakes.get(stakeId);
    if (!stake) throw new Error("Stake not found");
    
    const updated: Stake = {
      ...stake,
      isEliminated: true,
      eliminatedBy,
    };
    this.stakes.set(stakeId, updated);
    return updated;
  }
}

export const storage = new MemStorage();
