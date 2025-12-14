import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Mock ERC-20 Creator Coins
export const tokens = pgTable("tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  symbol: text("symbol").notNull(),
  address: text("address").notNull(),
  decimals: integer("decimals").notNull().default(18),
  logoUrl: text("logo_url"),
});

export const insertTokenSchema = createInsertSchema(tokens).omit({ id: true });
export type InsertToken = z.infer<typeof insertTokenSchema>;
export type Token = typeof tokens.$inferSelect;

// Game Rounds
export const gameRounds = pgTable("game_rounds", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  status: text("status").notNull().default("waiting"),
  totalPot: decimal("total_pot", { precision: 36, scale: 18 }).notNull().default("0"),
  winnerId: varchar("winner_id"),
  startedAt: timestamp("started_at"),
  endedAt: timestamp("ended_at"),
});

export const insertGameRoundSchema = createInsertSchema(gameRounds).omit({ id: true });
export type InsertGameRound = z.infer<typeof insertGameRoundSchema>;
export type GameRound = typeof gameRounds.$inferSelect;

// Player Stakes
export const stakes = pgTable("stakes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roundId: varchar("round_id").notNull(),
  walletAddress: text("wallet_address").notNull(),
  tokenId: varchar("token_id").notNull(),
  amount: decimal("amount", { precision: 36, scale: 18 }).notNull(),
  initialMass: integer("initial_mass").notNull(),
  isEliminated: boolean("is_eliminated").notNull().default(false),
  eliminatedBy: varchar("eliminated_by"),
});

export const insertStakeSchema = createInsertSchema(stakes).omit({ id: true });
export type InsertStake = z.infer<typeof insertStakeSchema>;
export type Stake = typeof stakes.$inferSelect;

// Player Statistics (for leaderboard)
export const players = pgTable("players", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  walletAddress: text("wallet_address").notNull().unique(),
  totalWins: integer("total_wins").notNull().default(0),
  totalGames: integer("total_games").notNull().default(0),
  totalEarnings: decimal("total_earnings", { precision: 36, scale: 18 }).notNull().default("0"),
  totalEliminations: integer("total_eliminations").notNull().default(0),
  highestMass: integer("highest_mass").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
  lastPlayedAt: timestamp("last_played_at"),
});

export const insertPlayerSchema = createInsertSchema(players).omit({ id: true, createdAt: true });
export type InsertPlayer = z.infer<typeof insertPlayerSchema>;
export type Player = typeof players.$inferSelect;

// Wallet Profiles (persistent inventory and settings)
export const walletProfiles = pgTable("wallet_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  walletAddress: text("wallet_address").notNull().unique(),
  coins: integer("coins").notNull().default(500),
  gems: integer("gems").notNull().default(5),
  ownedItems: text("owned_items").array().notNull().default(sql`ARRAY[]::text[]`),
  equippedSkin: text("equipped_skin"),
  equippedUpgrades: text("equipped_upgrades").array().notNull().default(sql`ARRAY[]::text[]`),
  level: integer("level").notNull().default(1),
  xp: integer("xp").notNull().default(0),
  gamesPlayed: integer("games_played").notNull().default(0),
  totalMassGained: integer("total_mass_gained").notNull().default(0),
  highScore: integer("high_score").notNull().default(0),
  objectsConsumed: integer("objects_consumed").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
  lastActiveAt: timestamp("last_active_at").defaultNow(),
});

export const insertWalletProfileSchema = createInsertSchema(walletProfiles).omit({ id: true, createdAt: true, lastActiveAt: true });
export type InsertWalletProfile = z.infer<typeof insertWalletProfileSchema>;
export type WalletProfile = typeof walletProfiles.$inferSelect;

// Promo Codes
export const promoCodes = pgTable("promo_codes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  code: text("code").notNull().unique(),
  coinsReward: integer("coins_reward").notNull().default(0),
  gemsReward: integer("gems_reward").notNull().default(0),
  maxUses: integer("max_uses").notNull().default(100),
  usedCount: integer("used_count").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPromoCodeSchema = createInsertSchema(promoCodes).omit({ id: true, createdAt: true, usedCount: true });
export type InsertPromoCode = z.infer<typeof insertPromoCodeSchema>;
export type PromoCode = typeof promoCodes.$inferSelect;

// Promo Code Redemptions (track which wallets used which codes)
export const promoRedemptions = pgTable("promo_redemptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  walletAddress: text("wallet_address").notNull(),
  promoCodeId: varchar("promo_code_id").notNull(),
  redeemedAt: timestamp("redeemed_at").defaultNow(),
});

export const insertPromoRedemptionSchema = createInsertSchema(promoRedemptions).omit({ id: true, redeemedAt: true });
export type InsertPromoRedemption = z.infer<typeof insertPromoRedemptionSchema>;
export type PromoRedemption = typeof promoRedemptions.$inferSelect;

// Coin Transactions (for purchase history)
export const coinTransactions = pgTable("coin_transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  walletAddress: text("wallet_address").notNull(),
  type: text("type").notNull(), // 'purchase', 'earned', 'spent', 'promo'
  amount: integer("amount").notNull(),
  currency: text("currency").notNull().default("coins"), // 'coins' or 'gems'
  description: text("description"),
  txHash: text("tx_hash"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCoinTransactionSchema = createInsertSchema(coinTransactions).omit({ id: true, createdAt: true });
export type InsertCoinTransaction = z.infer<typeof insertCoinTransactionSchema>;
export type CoinTransaction = typeof coinTransactions.$inferSelect;

// Relations
export const gameRoundsRelations = relations(gameRounds, ({ many }) => ({
  stakes: many(stakes),
}));

export const stakesRelations = relations(stakes, ({ one }) => ({
  round: one(gameRounds, {
    fields: [stakes.roundId],
    references: [gameRounds.id],
  }),
}));

export const promoRedemptionsRelations = relations(promoRedemptions, ({ one }) => ({
  promoCode: one(promoCodes, {
    fields: [promoRedemptions.promoCodeId],
    references: [promoCodes.id],
  }),
}));

// Frontend Types for Game State
export interface PlayerState {
  id: string;
  walletAddress: string;
  x: number;
  y: number;
  mass: number;
  energy: number;
  consumedObjects: number;
  isEliminated: boolean;
  color: string;
  name: string;
  avatarUrl?: string;
  skin?: SkinData;
}

export interface SkinData {
  color: string;
  gradient?: string[];
  glow?: boolean;
  pattern?: string;
}

export interface ConsumableObject {
  id: string;
  type: 'dust' | 'trash' | 'tree';
  x: number;
  y: number;
  value: number;
  consumed: boolean;
}

export interface GameState {
  roundId: string;
  status: 'waiting' | 'staking' | 'playing' | 'ended';
  players: PlayerState[];
  consumables: ConsumableObject[];
  totalPot: string;
  timeRemaining: number;
  winner?: PlayerState;
}

// Staking Form Schema
export const stakingFormSchema = z.object({
  tokenId: z.string().min(1, "Please select a token"),
  amount: z.string().min(1, "Please enter an amount").refine(
    (val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0,
    "Amount must be greater than 0"
  ),
});

export type StakingFormData = z.infer<typeof stakingFormSchema>;

// Promo Code Form Schema
export const promoCodeFormSchema = z.object({
  code: z.string().min(3, "Code must be at least 3 characters").max(20, "Code too long"),
});

export type PromoCodeFormData = z.infer<typeof promoCodeFormSchema>;

// Game Mode
export type GameMode = 'solo' | 'multiplayer';

// Extended Consumable Types with tiers
export type ConsumableTier = 'small' | 'medium' | 'large' | 'epic';

export interface ConsumableConfig {
  type: string;
  tier: ConsumableTier;
  value: number;
  minMassToConsume: number;
  radius: number;
  color: number;
  strokeColor?: number;
  label?: string;
}

// Store/Upgrade Types
export interface StoreItem {
  id: string;
  name: string;
  description: string;
  category: 'upgrade' | 'skin' | 'powerup';
  price: number;
  currency: 'coins' | 'gems';
  icon: string;
  effect?: {
    type: 'speed' | 'mass_gain' | 'energy' | 'starting_mass';
    value: number;
  };
  skinData?: SkinData;
  unlocked: boolean;
  owned: boolean;
  equipped?: boolean;
}

export interface PlayerInventory {
  walletAddress: string;
  coins: number;
  gems: number;
  ownedItems: string[];
  equippedSkin: string | null;
  equippedUpgrades: string[];
  level: number;
  xp: number;
  stats: {
    gamesPlayed: number;
    totalMassGained: number;
    highScore: number;
    objectsConsumed: number;
  };
}

// Level System
export interface LevelConfig {
  level: number;
  xpRequired: number;
  rewards: {
    coins?: number;
    gems?: number;
    unlockItems?: string[];
  };
}

export const LEVEL_CONFIGS: LevelConfig[] = [
  { level: 1, xpRequired: 0, rewards: { coins: 0 } },
  { level: 2, xpRequired: 100, rewards: { coins: 100 } },
  { level: 3, xpRequired: 300, rewards: { coins: 150 } },
  { level: 4, xpRequired: 600, rewards: { coins: 200, gems: 2 } },
  { level: 5, xpRequired: 1000, rewards: { coins: 300, gems: 3, unlockItems: ['skin-neon'] } },
  { level: 6, xpRequired: 1500, rewards: { coins: 400 } },
  { level: 7, xpRequired: 2200, rewards: { coins: 500, gems: 5 } },
  { level: 8, xpRequired: 3000, rewards: { coins: 600 } },
  { level: 9, xpRequired: 4000, rewards: { coins: 750, gems: 8 } },
  { level: 10, xpRequired: 5500, rewards: { coins: 1000, gems: 10, unlockItems: ['skin-legendary'] } },
];

// Coin Purchase Packages
export interface CoinPackage {
  id: string;
  coins: number;
  bonusCoins: number;
  priceUSD: number;
  popular?: boolean;
  bestValue?: boolean;
}

export const COIN_PACKAGES: CoinPackage[] = [
  { id: 'starter', coins: 500, bonusCoins: 0, priceUSD: 0.99 },
  { id: 'basic', coins: 1200, bonusCoins: 100, priceUSD: 1.99 },
  { id: 'popular', coins: 3000, bonusCoins: 500, priceUSD: 4.99, popular: true },
  { id: 'pro', coins: 7000, bonusCoins: 1500, priceUSD: 9.99 },
  { id: 'ultimate', coins: 20000, bonusCoins: 5000, priceUSD: 24.99, bestValue: true },
];
