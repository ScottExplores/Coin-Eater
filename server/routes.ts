import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";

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
      const { winnerId } = req.body;
      const round = await storage.endRound(req.params.roundId, winnerId);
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

  return httpServer;
}
