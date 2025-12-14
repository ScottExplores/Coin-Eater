import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { matchmakingQueue } from "./matchmaking";

// Mock ERC-20 Creator Coins on Base Network
const MOCK_TOKENS = [
  {
    id: "1",
    name: "Base Creator Coin",
    symbol: "BCC",
    address: "0x1234567890123456789012345678901234567890",
    decimals: 18,
    logoUrl: null,
  },
  {
    id: "2",
    name: "DeFi Degen Token",
    symbol: "DEGEN",
    address: "0x2345678901234567890123456789012345678901",
    decimals: 18,
    logoUrl: null,
  },
  {
    id: "3",
    name: "Moon Whale Coin",
    symbol: "MOON",
    address: "0x3456789012345678901234567890123456789012",
    decimals: 18,
    logoUrl: null,
  },
  {
    id: "4",
    name: "Crypto King Token",
    symbol: "KING",
    address: "0x4567890123456789012345678901234567890123",
    decimals: 18,
    logoUrl: null,
  },
  {
    id: "5",
    name: "NFT Lord Coin",
    symbol: "LORD",
    address: "0x5678901234567890123456789012345678901234",
    decimals: 18,
    logoUrl: null,
  },
];

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Get available tokens
  app.get("/api/tokens", (_req, res) => {
    res.json(MOCK_TOKENS);
  });

  // Get current game round
  app.get("/api/rounds/current", async (_req, res) => {
    try {
      const round = await storage.getCurrentRound();
      res.json(round);
    } catch (error) {
      res.status(500).json({ message: "Failed to get current round" });
    }
  });

  // Create a new game round
  app.post("/api/rounds", async (_req, res) => {
    try {
      const round = await storage.createRound();
      res.json(round);
    } catch (error) {
      res.status(500).json({ message: "Failed to create round" });
    }
  });

  // Stake tokens to join a round
  app.post("/api/stakes", async (req, res) => {
    try {
      const { roundId, walletAddress, tokenId, amount } = req.body;
      
      if (!roundId || !walletAddress || !tokenId || !amount) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      const stake = await storage.createStake({
        roundId,
        walletAddress,
        tokenId,
        amount,
        initialMass: Math.max(50, Math.floor(parseFloat(amount) * 10)),
        isEliminated: false,
        eliminatedBy: null,
      });

      res.json(stake);
    } catch (error) {
      res.status(500).json({ message: "Failed to create stake" });
    }
  });

  // Get stakes for a round
  app.get("/api/rounds/:roundId/stakes", async (req, res) => {
    try {
      const stakes = await storage.getStakesByRound(req.params.roundId);
      res.json(stakes);
    } catch (error) {
      res.status(500).json({ message: "Failed to get stakes" });
    }
  });

  // Eliminate a player
  app.post("/api/stakes/:stakeId/eliminate", async (req, res) => {
    try {
      const { eliminatedBy } = req.body;
      const stake = await storage.eliminatePlayer(req.params.stakeId, eliminatedBy);
      res.json(stake);
    } catch (error) {
      res.status(500).json({ message: "Failed to eliminate player" });
    }
  });

  // End a round and declare winner
  app.post("/api/rounds/:roundId/end", async (req, res) => {
    try {
      const { winnerId, winnerWallet, winnerEarnings, eliminationCounts } = req.body;
      const round = await storage.endRound(req.params.roundId, winnerId);
      
      // Update winner's player stats using SQL-precise arithmetic
      if (winnerWallet && typeof winnerWallet === 'string') {
        await storage.getOrCreatePlayer(winnerWallet);
        await storage.incrementPlayerStats(winnerWallet, 1, 1, 0);
        // Validate winnerEarnings is a valid numeric string
        if (winnerEarnings && typeof winnerEarnings === 'string' && !isNaN(Number(winnerEarnings))) {
          await storage.addPlayerEarnings(winnerWallet, winnerEarnings);
        }
      }
      
      // Update elimination counts for all players using SQL-precise arithmetic
      if (eliminationCounts && typeof eliminationCounts === 'object') {
        for (const [wallet, count] of Object.entries(eliminationCounts)) {
          // Validate wallet is string and count is a number
          if (typeof wallet === 'string' && typeof count === 'number' && Number.isInteger(count) && count > 0) {
            await storage.getOrCreatePlayer(wallet);
            await storage.incrementPlayerStats(wallet, 0, 0, count);
          }
        }
      }
      
      res.json(round);
    } catch (error) {
      res.status(500).json({ message: "Failed to end round" });
    }
  });

  // Get round by ID
  app.get("/api/rounds/:roundId", async (req, res) => {
    try {
      const round = await storage.getRound(req.params.roundId);
      if (!round) {
        return res.status(404).json({ message: "Round not found" });
      }
      res.json(round);
    } catch (error) {
      res.status(500).json({ message: "Failed to get round" });
    }
  });

  // Get leaderboard
  app.get("/api/leaderboard", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const leaderboard = await storage.getLeaderboard(limit);
      res.json(leaderboard);
    } catch (error) {
      res.status(500).json({ message: "Failed to get leaderboard" });
    }
  });

  // Get player stats by wallet address
  app.get("/api/players/:walletAddress", async (req, res) => {
    try {
      const player = await storage.getOrCreatePlayer(req.params.walletAddress);
      res.json(player);
    } catch (error) {
      res.status(500).json({ message: "Failed to get player stats" });
    }
  });

  // Record game participation (increment totalGames for non-winners)
  app.post("/api/players/:walletAddress/game-played", async (req, res) => {
    try {
      const { highestMass } = req.body;
      const walletAddress = req.params.walletAddress;
      const player = await storage.getOrCreatePlayer(walletAddress);
      
      // Increment games using SQL-precise arithmetic
      await storage.incrementPlayerStats(walletAddress, 0, 1, 0);
      
      // Update highest mass if new record
      if (highestMass && highestMass > (player.highestMass || 0)) {
        await storage.updatePlayerStats(walletAddress, { highestMass });
      }
      
      const updated = await storage.getOrCreatePlayer(walletAddress);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to record game played" });
    }
  });

  // Get matchmaking queue status
  app.get("/api/matchmaking/status", (_req, res) => {
    try {
      const status = matchmakingQueue.getQueueStatus();
      res.json(status);
    } catch (error) {
      res.status(500).json({ message: "Failed to get matchmaking status" });
    }
  });

  return httpServer;
}
