import { eq, or, desc, sql, and } from "drizzle-orm";
import { db } from "./db";
import { 
  gameRounds, 
  stakes, 
  players,
  walletProfiles,
  promoCodes,
  promoRedemptions,
  coinTransactions,
  type GameRound, 
  type Stake,
  type Player,
  type InsertPlayer,
  type WalletProfile,
  type PromoCode,
  type PromoRedemption,
  type CoinTransaction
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

  // Wallet profile operations
  getOrCreateWalletProfile(walletAddress: string): Promise<WalletProfile>;
  updateWalletProfile(walletAddress: string, updates: Partial<WalletProfile>): Promise<WalletProfile>;
  addCoins(walletAddress: string, coins: number, gems?: number): Promise<WalletProfile>;
  spendCoins(walletAddress: string, coins: number, gems?: number): Promise<WalletProfile>;

  // Promo code operations
  getPromoCode(code: string): Promise<PromoCode | undefined>;
  redeemPromoCode(walletAddress: string, code: string): Promise<{ success: boolean; message: string; reward?: { coins: number; gems: number } }>;
  hasRedeemedPromoCode(walletAddress: string, promoCodeId: string): Promise<boolean>;

  // Transaction operations
  recordTransaction(transaction: Omit<CoinTransaction, "id" | "createdAt">): Promise<CoinTransaction>;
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

  async getOrCreateWalletProfile(walletAddress: string): Promise<WalletProfile> {
    const [existing] = await db
      .select()
      .from(walletProfiles)
      .where(eq(walletProfiles.walletAddress, walletAddress));
    
    if (existing) return existing;
    
    const [created] = await db
      .insert(walletProfiles)
      .values({ walletAddress })
      .returning();
    
    return created;
  }

  async updateWalletProfile(walletAddress: string, updates: Partial<WalletProfile>): Promise<WalletProfile> {
    const [updated] = await db
      .update(walletProfiles)
      .set({ ...updates, lastActiveAt: new Date() })
      .where(eq(walletProfiles.walletAddress, walletAddress))
      .returning();
    
    if (!updated) throw new Error("Wallet profile not found");
    return updated;
  }

  async addCoins(walletAddress: string, coins: number, gems: number = 0): Promise<WalletProfile> {
    await this.getOrCreateWalletProfile(walletAddress);
    
    const [updated] = await db
      .update(walletProfiles)
      .set({
        coins: sql`${walletProfiles.coins} + ${coins}`,
        gems: sql`${walletProfiles.gems} + ${gems}`,
        lastActiveAt: new Date()
      })
      .where(eq(walletProfiles.walletAddress, walletAddress))
      .returning();
    
    if (!updated) throw new Error("Wallet profile not found");
    return updated;
  }

  async spendCoins(walletAddress: string, coins: number, gems: number = 0): Promise<WalletProfile> {
    const profile = await this.getOrCreateWalletProfile(walletAddress);
    
    if (profile.coins < coins) throw new Error("Insufficient coins");
    if (profile.gems < gems) throw new Error("Insufficient gems");
    
    const [updated] = await db
      .update(walletProfiles)
      .set({
        coins: sql`${walletProfiles.coins} - ${coins}`,
        gems: sql`${walletProfiles.gems} - ${gems}`,
        lastActiveAt: new Date()
      })
      .where(eq(walletProfiles.walletAddress, walletAddress))
      .returning();
    
    if (!updated) throw new Error("Wallet profile not found");
    return updated;
  }

  async getPromoCode(code: string): Promise<PromoCode | undefined> {
    const [promo] = await db
      .select()
      .from(promoCodes)
      .where(eq(promoCodes.code, code.toUpperCase()));
    return promo || undefined;
  }

  async hasRedeemedPromoCode(walletAddress: string, promoCodeId: string): Promise<boolean> {
    const [existing] = await db
      .select()
      .from(promoRedemptions)
      .where(and(
        eq(promoRedemptions.walletAddress, walletAddress),
        eq(promoRedemptions.promoCodeId, promoCodeId)
      ));
    return !!existing;
  }

  async redeemPromoCode(walletAddress: string, code: string): Promise<{ success: boolean; message: string; reward?: { coins: number; gems: number } }> {
    const promo = await this.getPromoCode(code);
    
    if (!promo) {
      return { success: false, message: "Invalid promo code" };
    }
    
    if (!promo.isActive) {
      return { success: false, message: "This promo code is no longer active" };
    }
    
    if (promo.expiresAt && new Date() > promo.expiresAt) {
      return { success: false, message: "This promo code has expired" };
    }
    
    if (promo.usedCount >= promo.maxUses) {
      return { success: false, message: "This promo code has reached its usage limit" };
    }
    
    const alreadyRedeemed = await this.hasRedeemedPromoCode(walletAddress, promo.id);
    if (alreadyRedeemed) {
      return { success: false, message: "You have already redeemed this promo code" };
    }
    
    await this.getOrCreateWalletProfile(walletAddress);
    await this.addCoins(walletAddress, promo.coinsReward, promo.gemsReward);
    
    await db.insert(promoRedemptions).values({
      walletAddress,
      promoCodeId: promo.id
    });
    
    await db
      .update(promoCodes)
      .set({ usedCount: sql`${promoCodes.usedCount} + 1` })
      .where(eq(promoCodes.id, promo.id));
    
    await this.recordTransaction({
      walletAddress,
      type: 'promo',
      amount: promo.coinsReward,
      currency: 'coins',
      description: `Promo code: ${code.toUpperCase()}`,
      txHash: null
    });
    
    if (promo.gemsReward > 0) {
      await this.recordTransaction({
        walletAddress,
        type: 'promo',
        amount: promo.gemsReward,
        currency: 'gems',
        description: `Promo code: ${code.toUpperCase()}`,
        txHash: null
      });
    }
    
    return { 
      success: true, 
      message: `You received ${promo.coinsReward} coins${promo.gemsReward > 0 ? ` and ${promo.gemsReward} gems` : ''}!`,
      reward: { coins: promo.coinsReward, gems: promo.gemsReward }
    };
  }

  async recordTransaction(transaction: Omit<CoinTransaction, "id" | "createdAt">): Promise<CoinTransaction> {
    const [created] = await db
      .insert(coinTransactions)
      .values(transaction)
      .returning();
    return created;
  }
}

export const storage = new DatabaseStorage();
