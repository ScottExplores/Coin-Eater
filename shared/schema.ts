import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, boolean, timestamp } from "drizzle-orm/pg-core";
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
  status: text("status").notNull().default("waiting"), // waiting, active, completed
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
  skinData?: {
    color: string;
    gradient?: string[];
    glow?: boolean;
    pattern?: string;
  };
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
  stats: {
    gamesPlayed: number;
    totalMassGained: number;
    highScore: number;
    objectsConsumed: number;
  };
}
