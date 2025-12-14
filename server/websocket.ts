import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";
import type { PlayerState, ConsumableObject, GameState } from "@shared/schema";
import { storage } from "./storage";
import { matchmakingQueue } from "./matchmaking";

interface ConnectedPlayer {
  ws: WebSocket;
  walletAddress: string;
  roundId: string;
  stakeId: string | null;
  playerState: PlayerState | null;
}

interface GameRoom {
  roundId: string;
  status: 'waiting' | 'staking' | 'playing' | 'ended';
  players: Map<string, ConnectedPlayer>;
  consumables: ConsumableObject[];
  totalPot: string;
  timeRemaining: number;
  gameLoopInterval: NodeJS.Timeout | null;
  eliminationCounts: Map<string, number>;
  isStarting: boolean;
}

type ClientMessage = 
  | { type: 'join'; roundId: string; walletAddress: string }
  | { type: 'ready'; stakeId: string }
  | { type: 'move'; x: number; y: number; mass: number }
  | { type: 'consume'; objectId: string }
  | { type: 'eliminate'; targetId: string }
  | { type: 'leave' }
  | { type: 'queue_join'; walletAddress: string; tokenId: string; amount: string }
  | { type: 'queue_leave'; walletAddress: string };

type ServerMessage =
  | { type: 'joined'; playerId: string; gameState: GameState }
  | { type: 'playerJoined'; player: PlayerState }
  | { type: 'playerLeft'; playerId: string }
  | { type: 'gameState'; state: GameState }
  | { type: 'playerMoved'; playerId: string; x: number; y: number; mass: number }
  | { type: 'objectConsumed'; objectId: string; playerId: string }
  | { type: 'playerEliminated'; playerId: string; eliminatedBy: string }
  | { type: 'gameStarted'; timeRemaining: number }
  | { type: 'gameEnded'; winner: PlayerState | null; totalPot: string }
  | { type: 'error'; message: string };

const GAME_DURATION = 120;
const WORLD_SIZE = 2000;
const PLAYER_COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F'];

const rooms = new Map<string, GameRoom>();

function generateConsumables(count: number): ConsumableObject[] {
  const types: ConsumableObject['type'][] = ['dust', 'trash', 'tree'];
  const consumables: ConsumableObject[] = [];
  
  for (let i = 0; i < count; i++) {
    const type = types[Math.floor(Math.random() * types.length)];
    consumables.push({
      id: `obj_${Date.now()}_${i}`,
      type,
      x: Math.random() * WORLD_SIZE,
      y: Math.random() * WORLD_SIZE,
      value: type === 'dust' ? 1 : type === 'trash' ? 3 : 5,
      consumed: false
    });
  }
  
  return consumables;
}

async function getOrCreateRoom(roundId: string): Promise<GameRoom | null> {
  let room = rooms.get(roundId);
  if (room) return room;
  
  const dbRound = await storage.getRound(roundId);
  if (!dbRound) return null;
  
  room = {
    roundId,
    status: dbRound.status === 'completed' ? 'ended' : 'waiting',
    players: new Map(),
    consumables: generateConsumables(100),
    totalPot: dbRound.totalPot || '0',
    timeRemaining: GAME_DURATION,
    gameLoopInterval: null,
    eliminationCounts: new Map(),
    isStarting: false
  };
  rooms.set(roundId, room);
  
  return room;
}

function buildGameState(room: GameRoom): GameState {
  const players: PlayerState[] = [];
  room.players.forEach((player) => {
    if (player.playerState) {
      players.push(player.playerState);
    }
  });
  
  return {
    roundId: room.roundId,
    status: room.status,
    players,
    consumables: room.consumables.filter(c => !c.consumed),
    totalPot: room.totalPot,
    timeRemaining: room.timeRemaining,
    winner: room.status === 'ended' ? players.find(p => !p.isEliminated) : undefined
  };
}

function broadcast(room: GameRoom, message: ServerMessage, excludeWallet?: string) {
  const data = JSON.stringify(message);
  room.players.forEach((player) => {
    if (player.walletAddress !== excludeWallet && player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(data);
    }
  });
}

function send(ws: WebSocket, message: ServerMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message));
  }
}

async function startGameLoop(room: GameRoom) {
  // Synchronous guards before any async work to prevent race conditions
  if (room.gameLoopInterval) return;
  if (room.status !== 'waiting') return;
  if (room.isStarting) return;
  
  // Set flags immediately (synchronously) to prevent concurrent startGameLoop calls
  room.isStarting = true;
  room.status = 'playing';
  room.timeRemaining = GAME_DURATION;
  
  await storage.updateRound(room.roundId, { status: 'active', startedAt: new Date() });
  
  broadcast(room, { type: 'gameStarted', timeRemaining: room.timeRemaining });
  
  room.gameLoopInterval = setInterval(async () => {
    room.timeRemaining--;
    
    if (room.timeRemaining <= 0 || getActivePlayers(room).length <= 1) {
      // Clear interval immediately to prevent further ticks during async endGame
      if (room.gameLoopInterval) {
        clearInterval(room.gameLoopInterval);
        room.gameLoopInterval = null;
      }
      await endGame(room);
    } else {
      broadcast(room, { type: 'gameState', state: buildGameState(room) });
    }
  }, 1000);
}

function getActivePlayers(room: GameRoom): ConnectedPlayer[] {
  return Array.from(room.players.values()).filter(
    p => p.playerState && !p.playerState.isEliminated
  );
}

async function endGame(room: GameRoom) {
  if (room.gameLoopInterval) {
    clearInterval(room.gameLoopInterval);
    room.gameLoopInterval = null;
  }
  
  room.status = 'ended';
  const activePlayers = getActivePlayers(room);
  const winner = activePlayers.length === 1 ? activePlayers[0] : null;
  
  // Get all players who participated (had a stakeId)
  const participants = Array.from(room.players.values()).filter(p => p.stakeId && p.playerState);
  
  if (winner && winner.stakeId) {
    const winnerEarnings = (parseFloat(room.totalPot) * 0.9).toString();
    
    await storage.endRound(room.roundId, winner.stakeId);
    await storage.getOrCreatePlayer(winner.walletAddress);
    await storage.incrementPlayerStats(winner.walletAddress, 1, 1, 0);
    await storage.addPlayerEarnings(winner.walletAddress, winnerEarnings);
    
    // Update elimination counts
    const eliminationEntries = Array.from(room.eliminationCounts.entries());
    for (let i = 0; i < eliminationEntries.length; i++) {
      const [wallet, count] = eliminationEntries[i];
      if (count > 0) {
        await storage.getOrCreatePlayer(wallet);
        await storage.incrementPlayerStats(wallet, 0, 0, count);
      }
    }
    
    // Update loser stats with proper await using Promise.all
    const loserUpdates = participants
      .filter(p => p.walletAddress !== winner.walletAddress)
      .map(async (p) => {
        await storage.getOrCreatePlayer(p.walletAddress);
        await storage.incrementPlayerStats(p.walletAddress, 0, 1, 0);
        if (p.playerState && p.playerState.mass > 0) {
          await storage.updatePlayerStats(p.walletAddress, { 
            highestMass: Math.max(p.playerState.mass, 0) 
          });
        }
      });
    await Promise.all(loserUpdates);
  } else {
    // No winner scenario - finalize the round without a winner
    await storage.updateRound(room.roundId, { 
      status: 'completed', 
      endedAt: new Date() 
    });
    
    // Still track participation for all ready players
    const participationUpdates = participants.map(async (p) => {
      await storage.getOrCreatePlayer(p.walletAddress);
      await storage.incrementPlayerStats(p.walletAddress, 0, 1, 0);
      if (p.playerState && p.playerState.mass > 0) {
        await storage.updatePlayerStats(p.walletAddress, { 
          highestMass: Math.max(p.playerState.mass, 0) 
        });
      }
    });
    await Promise.all(participationUpdates);
    
    // Update elimination counts even without a winner
    const eliminationEntries = Array.from(room.eliminationCounts.entries());
    for (let i = 0; i < eliminationEntries.length; i++) {
      const [wallet, count] = eliminationEntries[i];
      if (count > 0) {
        await storage.getOrCreatePlayer(wallet);
        await storage.incrementPlayerStats(wallet, 0, 0, count);
      }
    }
  }
  
  broadcast(room, { 
    type: 'gameEnded', 
    winner: winner?.playerState || null, 
    totalPot: room.totalPot 
  });
  
  setTimeout(() => {
    rooms.delete(room.roundId);
  }, 30000);
}

async function handleMessage(ws: WebSocket, message: ClientMessage, connectedPlayer: ConnectedPlayer | null): Promise<ConnectedPlayer | null> {
  switch (message.type) {
    case 'join': {
      if (!message.roundId || typeof message.roundId !== 'string') {
        send(ws, { type: 'error', message: 'Invalid round ID' });
        return null;
      }
      if (!message.walletAddress || typeof message.walletAddress !== 'string') {
        send(ws, { type: 'error', message: 'Invalid wallet address' });
        return null;
      }
      
      const room = await getOrCreateRoom(message.roundId);
      if (!room) {
        send(ws, { type: 'error', message: 'Round not found' });
        return null;
      }
      
      if (room.status === 'ended') {
        send(ws, { type: 'error', message: 'Game has already ended' });
        return null;
      }
      
      const existingPlayer = room.players.get(message.walletAddress);
      if (existingPlayer) {
        existingPlayer.ws.close();
      }
      
      const newPlayer: ConnectedPlayer = {
        ws,
        walletAddress: message.walletAddress,
        roundId: message.roundId,
        stakeId: null,
        playerState: null
      };
      
      room.players.set(message.walletAddress, newPlayer);
      
      send(ws, { 
        type: 'joined', 
        playerId: message.walletAddress,
        gameState: buildGameState(room)
      });
      
      return newPlayer;
    }
    
    case 'ready': {
      if (!connectedPlayer) {
        send(ws, { type: 'error', message: 'Not connected to a room' });
        return null;
      }
      
      if (!message.stakeId || typeof message.stakeId !== 'string') {
        send(ws, { type: 'error', message: 'Invalid stake ID' });
        return null;
      }
      
      const room = rooms.get(connectedPlayer.roundId);
      if (!room) {
        send(ws, { type: 'error', message: 'Room not found' });
        return null;
      }
      
      const stake = await storage.getStake(message.stakeId);
      if (!stake) {
        send(ws, { type: 'error', message: 'Stake not found' });
        return null;
      }
      
      if (stake.walletAddress !== connectedPlayer.walletAddress) {
        send(ws, { type: 'error', message: 'Stake does not belong to this wallet' });
        return null;
      }
      
      if (stake.roundId !== connectedPlayer.roundId) {
        send(ws, { type: 'error', message: 'Stake is for a different round' });
        return null;
      }
      
      // Assign a unique color by finding first unused color
      const usedColors = new Set<string>();
      room.players.forEach((p) => {
        if (p.playerState) {
          usedColors.add(p.playerState.color);
        }
      });
      let color = PLAYER_COLORS[0];
      for (let i = 0; i < PLAYER_COLORS.length; i++) {
        if (!usedColors.has(PLAYER_COLORS[i])) {
          color = PLAYER_COLORS[i];
          break;
        }
      }
      
      const playerState: PlayerState = {
        id: stake.id,
        walletAddress: stake.walletAddress,
        x: Math.random() * WORLD_SIZE,
        y: Math.random() * WORLD_SIZE,
        mass: stake.initialMass,
        energy: 100,
        consumedObjects: 0,
        isEliminated: false,
        color,
        name: `Player ${stake.walletAddress.slice(0, 6)}`
      };
      
      connectedPlayer.stakeId = stake.id;
      connectedPlayer.playerState = playerState;
      
      const dbRound = await storage.getRound(connectedPlayer.roundId);
      if (dbRound) {
        room.totalPot = dbRound.totalPot || '0';
      }
      
      // Send the player their own state first
      send(ws, { type: 'gameState', state: buildGameState(room) });
      
      // Then broadcast to others
      broadcast(room, { type: 'playerJoined', player: playerState }, connectedPlayer.walletAddress);
      
      const readyPlayers = Array.from(room.players.values()).filter(p => p.playerState !== null);
      if (readyPlayers.length >= 2 && room.status === 'waiting') {
        await startGameLoop(room);
      }
      
      return connectedPlayer;
    }
    
    case 'move': {
      if (!connectedPlayer?.playerState) return connectedPlayer;
      
      const room = rooms.get(connectedPlayer.roundId);
      if (!room || room.status !== 'playing') return connectedPlayer;
      
      if (typeof message.x !== 'number' || typeof message.y !== 'number' || typeof message.mass !== 'number') {
        return connectedPlayer;
      }
      
      connectedPlayer.playerState.x = Math.max(0, Math.min(WORLD_SIZE, message.x));
      connectedPlayer.playerState.y = Math.max(0, Math.min(WORLD_SIZE, message.y));
      connectedPlayer.playerState.mass = Math.max(1, message.mass);
      
      broadcast(room, {
        type: 'playerMoved',
        playerId: connectedPlayer.walletAddress,
        x: connectedPlayer.playerState.x,
        y: connectedPlayer.playerState.y,
        mass: connectedPlayer.playerState.mass
      }, connectedPlayer.walletAddress);
      
      return connectedPlayer;
    }
    
    case 'consume': {
      if (!connectedPlayer?.playerState) return connectedPlayer;
      
      const room = rooms.get(connectedPlayer.roundId);
      if (!room || room.status !== 'playing') return connectedPlayer;
      
      if (typeof message.objectId !== 'string') return connectedPlayer;
      
      const obj = room.consumables.find(c => c.id === message.objectId && !c.consumed);
      if (obj) {
        obj.consumed = true;
        connectedPlayer.playerState.mass += obj.value;
        connectedPlayer.playerState.consumedObjects++;
        
        broadcast(room, {
          type: 'objectConsumed',
          objectId: message.objectId,
          playerId: connectedPlayer.walletAddress
        });
      }
      
      return connectedPlayer;
    }
    
    case 'eliminate': {
      // Require attacker to have both playerState AND stakeId (be fully ready)
      if (!connectedPlayer?.playerState || !connectedPlayer.stakeId) {
        return connectedPlayer;
      }
      
      const room = rooms.get(connectedPlayer.roundId);
      if (!room || room.status !== 'playing') return connectedPlayer;
      
      if (typeof message.targetId !== 'string') return connectedPlayer;
      
      const targetPlayer = room.players.get(message.targetId);
      // Target must also have stakeId to be eliminated
      if (targetPlayer?.playerState && targetPlayer.stakeId && !targetPlayer.playerState.isEliminated) {
        if (connectedPlayer.playerState.mass <= targetPlayer.playerState.mass * 1.1) {
          return connectedPlayer;
        }
        
        targetPlayer.playerState.isEliminated = true;
        connectedPlayer.playerState.mass += Math.floor(targetPlayer.playerState.mass * 0.5);
        
        const currentCount = room.eliminationCounts.get(connectedPlayer.walletAddress) || 0;
        room.eliminationCounts.set(connectedPlayer.walletAddress, currentCount + 1);
        
        // Both stakeIds guaranteed to exist here
        await storage.eliminatePlayer(targetPlayer.stakeId, connectedPlayer.stakeId);
        
        broadcast(room, {
          type: 'playerEliminated',
          playerId: message.targetId,
          eliminatedBy: connectedPlayer.walletAddress
        });
        
        if (getActivePlayers(room).length <= 1) {
          await endGame(room);
        }
      }
      
      return connectedPlayer;
    }
    
    case 'leave': {
      if (!connectedPlayer) return null;
      
      const room = rooms.get(connectedPlayer.roundId);
      if (room) {
        room.players.delete(connectedPlayer.walletAddress);
        broadcast(room, { type: 'playerLeft', playerId: connectedPlayer.walletAddress });
        
        if (room.status === 'playing' && getActivePlayers(room).length <= 1) {
          await endGame(room);
        }
      }
      
      return null;
    }
    
    case 'queue_join': {
      if (!message.walletAddress || typeof message.walletAddress !== 'string') {
        send(ws, { type: 'error', message: 'Invalid wallet address' });
        return connectedPlayer;
      }
      if (!message.tokenId || typeof message.tokenId !== 'string') {
        send(ws, { type: 'error', message: 'Invalid token ID' });
        return connectedPlayer;
      }
      if (!message.amount || typeof message.amount !== 'string') {
        send(ws, { type: 'error', message: 'Invalid amount' });
        return connectedPlayer;
      }
      
      await matchmakingQueue.joinQueue(ws, message.walletAddress, message.tokenId, message.amount);
      return connectedPlayer;
    }
    
    case 'queue_leave': {
      if (!message.walletAddress || typeof message.walletAddress !== 'string') {
        send(ws, { type: 'error', message: 'Invalid wallet address' });
        return connectedPlayer;
      }
      
      matchmakingQueue.leaveQueue(message.walletAddress);
      return connectedPlayer;
    }
  }
  
  return connectedPlayer;
}

const wsToWallet = new Map<WebSocket, string>();

export function setupWebSocket(server: Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  
  wss.on('connection', (ws) => {
    let connectedPlayer: ConnectedPlayer | null = null;
    
    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString()) as ClientMessage;
        
        if (message.type === 'queue_join' && message.walletAddress) {
          wsToWallet.set(ws, message.walletAddress);
        }
        
        connectedPlayer = await handleMessage(ws, message, connectedPlayer);
      } catch (error) {
        send(ws, { type: 'error', message: 'Invalid message format' });
      }
    });
    
    ws.on('close', async () => {
      const queuedWallet = wsToWallet.get(ws);
      if (queuedWallet) {
        matchmakingQueue.handleDisconnect(queuedWallet);
        wsToWallet.delete(ws);
      }
      
      if (connectedPlayer) {
        await handleMessage(ws, { type: 'leave' }, connectedPlayer);
      }
    });
    
    ws.on('error', async (error) => {
      console.error('WebSocket error:', error);
      
      const queuedWallet = wsToWallet.get(ws);
      if (queuedWallet) {
        matchmakingQueue.handleDisconnect(queuedWallet);
        wsToWallet.delete(ws);
      }
      
      if (connectedPlayer) {
        await handleMessage(ws, { type: 'leave' }, connectedPlayer);
      }
    });
  });
  
  console.log('WebSocket server initialized on /ws');
  
  return wss;
}

export function updateRoomPot(roundId: string, totalPot: string) {
  const room = rooms.get(roundId);
  if (room) {
    room.totalPot = totalPot;
  }
}
