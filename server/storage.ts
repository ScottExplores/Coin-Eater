import { eq, or, desc, sql } from "drizzle-orm";
import { db } from "./db";
import { 
  gameRounds, 
  stakes, 
  players,
  type GameRound, 
  type Stake,
  type Player,
  type InsertPlayer
} from "@shared/schema";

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

  // Player statistics operations
  getOrCreatePlayer(walletAddress: string): Promise<Player>;
  updatePlayerStats(walletAddress: string, updates: Partial<Player>): Promise<Player>;
  addPlayerEarnings(walletAddress: string, earnings: string): Promise<Player>;
  incrementPlayerStats(walletAddress: string, wins: number, games: number, eliminations: number): Promise<Player>;
  getLeaderboard(limit?: number): Promise<Player[]>;
}

export class DatabaseStorage implements IStorage {
  async createRound(): Promise<GameRound> {
    const [round] = await db.insert(gameRounds).values({}).returning();
    return round;
  }

  async getRound(id: string): Promise<GameRound | undefined> {
    const [round] = await db.select().from(gameRounds).where(eq(gameRounds.id, id));
    return round || undefined;
  }

  async getCurrentRound(): Promise<GameRound | undefined> {
    // Try to find active or waiting round
    const [existingRound] = await db
      .select()
      .from(gameRounds)
      .where(or(eq(gameRounds.status, "active"), eq(gameRounds.status, "waiting")))
      .limit(1);
    
    if (existingRound) return existingRound;
    
    // Create new round if none exists
    return this.createRound();
  }

  async updateRound(id: string, updates: Partial<GameRound>): Promise<GameRound> {
    const [updated] = await db
      .update(gameRounds)
      .set(updates)
      .where(eq(gameRounds.id, id))
      .returning();
    
    if (!updated) throw new Error("Round not found");
    return updated;
  }

  async endRound(id: string, winnerId: string): Promise<GameRound> {
    const [updated] = await db
      .update(gameRounds)
      .set({
        status: "completed",
        winnerId,
        endedAt: new Date(),
      })
      .where(eq(gameRounds.id, id))
      .returning();
    
    if (!updated) throw new Error("Round not found");
    return updated;
  }

  async createStake(stakeData: Omit<Stake, "id">): Promise<Stake> {
    const [stake] = await db.insert(stakes).values(stakeData).returning();
    
    // Update round total pot using SQL-level arithmetic for precision
    // Use COALESCE for safety in case totalPot is NULL
    await db
      .update(gameRounds)
      .set({
        totalPot: sql`COALESCE(${gameRounds.totalPot}, 0) + ${stakeData.amount}::numeric`
      })
      .where(eq(gameRounds.id, stakeData.roundId));
    
    return stake;
  }

  async getStake(id: string): Promise<Stake | undefined> {
    const [stake] = await db.select().from(stakes).where(eq(stakes.id, id));
    return stake || undefined;
  }

  async getStakesByRound(roundId: string): Promise<Stake[]> {
    return db.select().from(stakes).where(eq(stakes.roundId, roundId));
  }

  async eliminatePlayer(stakeId: string, eliminatedBy: string): Promise<Stake> {
    const [updated] = await db
      .update(stakes)
      .set({ isEliminated: true, eliminatedBy })
      .where(eq(stakes.id, stakeId))
      .returning();
    
    if (!updated) throw new Error("Stake not found");
    return updated;
  }

  async getOrCreatePlayer(walletAddress: string): Promise<Player> {
    const [existing] = await db
      .select()
      .from(players)
      .where(eq(players.walletAddress, walletAddress));
    
    if (existing) return existing;
    
    const [created] = await db
      .insert(players)
      .values({ walletAddress })
      .returning();
    
    return created;
  }

  async updatePlayerStats(walletAddress: string, updates: Partial<Player>): Promise<Player> {
    const [updated] = await db
      .update(players)
      .set({ ...updates, lastPlayedAt: new Date() })
      .where(eq(players.walletAddress, walletAddress))
      .returning();
    
    if (!updated) throw new Error("Player not found");
    return updated;
  }

  async addPlayerEarnings(walletAddress: string, earnings: string): Promise<Player> {
    // Use COALESCE for safety in case totalEarnings is NULL
    const [updated] = await db
      .update(players)
      .set({
        totalEarnings: sql`COALESCE(${players.totalEarnings}, 0) + ${earnings}::numeric`,
        lastPlayedAt: new Date()
      })
      .where(eq(players.walletAddress, walletAddress))
      .returning();
    
    if (!updated) throw new Error("Player not found");
    return updated;
  }

  async incrementPlayerStats(walletAddress: string, wins: number, games: number, eliminations: number): Promise<Player> {
    const [updated] = await db
      .update(players)
      .set({
        totalWins: sql`${players.totalWins} + ${wins}`,
        totalGames: sql`${players.totalGames} + ${games}`,
        totalEliminations: sql`${players.totalEliminations} + ${eliminations}`,
        lastPlayedAt: new Date()
      })
      .where(eq(players.walletAddress, walletAddress))
      .returning();
    
    if (!updated) throw new Error("Player not found");
    return updated;
  }

  async getLeaderboard(limit: number = 10): Promise<Player[]> {
    return db
      .select()
      .from(players)
      .orderBy(desc(players.totalWins), desc(players.totalEarnings))
      .limit(limit);
  }
}

export const storage = new DatabaseStorage();
