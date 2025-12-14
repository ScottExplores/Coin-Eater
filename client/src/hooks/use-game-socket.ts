import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlayerState, GameState } from '@shared/schema';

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

interface UseGameSocketOptions {
  onGameState?: (state: GameState) => void;
  onPlayerJoined?: (player: PlayerState) => void;
  onPlayerLeft?: (playerId: string) => void;
  onPlayerMoved?: (playerId: string, x: number, y: number, mass: number) => void;
  onObjectConsumed?: (objectId: string, playerId: string) => void;
  onPlayerEliminated?: (playerId: string, eliminatedBy: string) => void;
  onGameStarted?: (timeRemaining: number) => void;
  onGameEnded?: (winner: PlayerState | null, totalPot: string) => void;
  onError?: (message: string) => void;
}

export function useGameSocket(options: UseGameSocketOptions = {}) {
  const wsRef = useRef<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const optionsRef = useRef(options);
  
  optionsRef.current = options;

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);

    ws.onopen = () => {
      setIsConnected(true);
    };

    ws.onclose = () => {
      setIsConnected(false);
      setPlayerId(null);
      setGameState(null);
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data) as ServerMessage;
        
        switch (message.type) {
          case 'joined':
            setPlayerId(message.playerId);
            setGameState(message.gameState);
            break;
            
          case 'playerJoined':
            optionsRef.current.onPlayerJoined?.(message.player);
            break;
            
          case 'playerLeft':
            optionsRef.current.onPlayerLeft?.(message.playerId);
            break;
            
          case 'gameState':
            setGameState(message.state);
            optionsRef.current.onGameState?.(message.state);
            break;
            
          case 'playerMoved':
            optionsRef.current.onPlayerMoved?.(message.playerId, message.x, message.y, message.mass);
            break;
            
          case 'objectConsumed':
            optionsRef.current.onObjectConsumed?.(message.objectId, message.playerId);
            break;
            
          case 'playerEliminated':
            optionsRef.current.onPlayerEliminated?.(message.playerId, message.eliminatedBy);
            break;
            
          case 'gameStarted':
            optionsRef.current.onGameStarted?.(message.timeRemaining);
            break;
            
          case 'gameEnded':
            optionsRef.current.onGameEnded?.(message.winner, message.totalPot);
            break;
            
          case 'error':
            optionsRef.current.onError?.(message.message);
            break;
        }
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };

    wsRef.current = ws;
  }, []);

  const disconnect = useCallback(() => {
    wsRef.current?.close();
    wsRef.current = null;
  }, []);

  const send = useCallback((message: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
    }
  }, []);

  const joinRoom = useCallback((roundId: string, walletAddress: string) => {
    send({ type: 'join', roundId, walletAddress });
  }, [send]);

  const setReady = useCallback((stakeId: string) => {
    send({ type: 'ready', stakeId });
  }, [send]);

  const sendMove = useCallback((x: number, y: number, mass: number) => {
    send({ type: 'move', x, y, mass });
  }, [send]);

  const consumeObject = useCallback((objectId: string) => {
    send({ type: 'consume', objectId });
  }, [send]);

  const eliminatePlayer = useCallback((targetId: string) => {
    send({ type: 'eliminate', targetId });
  }, [send]);

  const leaveRoom = useCallback(() => {
    send({ type: 'leave' });
  }, [send]);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    isConnected,
    playerId,
    gameState,
    connect,
    disconnect,
    joinRoom,
    setReady,
    sendMove,
    consumeObject,
    eliminatePlayer,
    leaveRoom
  };
}
