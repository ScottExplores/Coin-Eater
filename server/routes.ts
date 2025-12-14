import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { matchmakingQueue } from "./matchmaking";

// Mock ERC-20 Creator Coins on Base Network with token logos
const MOCK_TOKENS = [
  {
    id: "1",
    name: "Base Creator Coin",
    symbol: "BCC",
    address: "0x1234567890123456789012345678901234567890",
    decimals: 18,
    logoUrl: "https://dynamic-assets.coinbase.com/dbb4b4983bde81309ddab83eb598358eb44375b930b94687ebe38bc22e52c3b2125258ffb8477a5ef22e33d6bd72e32a506c391caa13af64c00e46613c3e5806/asset_icons/4113b082d21cc5fab17fc8f2d19fb996165bcce635e6900f7fc2d57c4ef33ae9.png",
  },
  {
    id: "2",
    name: "DeFi Degen Token",
    symbol: "DEGEN",
    address: "0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed",
    decimals: 18,
    logoUrl: "https://d3r81g40ber9u9.cloudfront.net/wallet/wais/3b/bf/3bbf118b5e6dc2f9e7fc607f6e7756292c0bf03596a4da728d62fcb858b8bc89-MGQ5NzI2M2MtMGVjMC00YTNiLWE4M2YtYjIyMmZhZGQwNDk2",
  },
  {
    id: "3",
    name: "Moon Whale Coin",
    symbol: "MOON",
    address: "0x3456789012345678901234567890123456789012",
    decimals: 18,
    logoUrl: "https://dynamic-assets.coinbase.com/290c55e3f3d3b34aab3ae8b1c4c1dfde4d4e695893d3b3cce2c31b15e8e2de62e79fd41f77b9e8d40fb5b78a9d1d96d1e4e42dfb2efe8c0e8b9d99c2a0f6f2b9/asset_icons/67ff7e0b0c4d0ef3c3e3a5f59c1f6c8b5e9d3e8e.png",
  },
  {
    id: "4",
    name: "Crypto King Token",
    symbol: "KING",
    address: "0x4567890123456789012345678901234567890123",
    decimals: 18,
    logoUrl: "https://dynamic-assets.coinbase.com/7fb37a3a3a8d9c9c9c9c9c9c9c9c9c9c9c9c9c9c9c9c9c9c9c9c9c9c9c9c9c9c9c/asset_icons/crown_token.png",
  },
  {
    id: "5",
    name: "NFT Lord Coin",
    symbol: "LORD",
    address: "0x5678901234567890123456789012345678901234",
    decimals: 18,
    logoUrl: "https://dynamic-assets.coinbase.com/6b63e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e6e/asset_icons/lord_token.png",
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

  // Get wallet profile
  app.get("/api/wallet-profile/:walletAddress", async (req, res) => {
    try {
      const profile = await storage.getOrCreateWalletProfile(req.params.walletAddress);
      res.json(profile);
    } catch (error) {
      res.status(500).json({ message: "Failed to get wallet profile" });
    }
  });

  // Update wallet profile
  app.patch("/api/wallet-profile/:walletAddress", async (req, res) => {
    try {
      const profile = await storage.updateWalletProfile(req.params.walletAddress, req.body);
      res.json(profile);
    } catch (error) {
      res.status(500).json({ message: "Failed to update wallet profile" });
    }
  });

  // Add coins to wallet (for purchases)
  app.post("/api/wallet-profile/:walletAddress/add-coins", async (req, res) => {
    try {
      const { coins, gems, txHash, packageId } = req.body;
      const walletAddress = req.params.walletAddress;
      
      const profile = await storage.addCoins(walletAddress, coins || 0, gems || 0);
      
      if (coins > 0) {
        await storage.recordTransaction({
          walletAddress,
          type: 'purchase',
          amount: coins,
          currency: 'coins',
          description: packageId ? `Coin package: ${packageId}` : 'Coin purchase',
          txHash: txHash || null
        });
      }
      
      res.json(profile);
    } catch (error) {
      res.status(500).json({ message: "Failed to add coins" });
    }
  });

  // Spend coins/gems from wallet (for item purchases)
  app.post("/api/wallet-profile/:walletAddress/spend", async (req, res) => {
    try {
      const { coins, gems } = req.body;
      const walletAddress = req.params.walletAddress;
      
      const profile = await storage.spendCoins(walletAddress, coins || 0, gems || 0);
      
      if (coins > 0) {
        await storage.recordTransaction({
          walletAddress,
          type: 'spent',
          amount: coins,
          currency: 'coins',
          description: 'Store purchase',
          txHash: null
        });
      }
      
      if (gems > 0) {
        await storage.recordTransaction({
          walletAddress,
          type: 'spent',
          amount: gems,
          currency: 'gems',
          description: 'Store purchase',
          txHash: null
        });
      }
      
      res.json(profile);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to spend coins" });
    }
  });

  // Redeem promo code
  app.post("/api/promo-codes/redeem", async (req, res) => {
    try {
      const { walletAddress, code } = req.body;
      
      if (!walletAddress || !code) {
        return res.status(400).json({ success: false, message: "Missing wallet address or code" });
      }
      
      const result = await storage.redeemPromoCode(walletAddress, code);
      res.json(result);
    } catch (error) {
      res.status(500).json({ success: false, message: "Failed to redeem promo code" });
    }
  });

  return httpServer;
}
