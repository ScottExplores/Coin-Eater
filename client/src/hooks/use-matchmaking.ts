import { useEffect, useRef, useCallback, useState } from "react";

interface MatchmakingState {
  isConnected: boolean;
  isQueued: boolean;
  position: number | null;
  queueSize: number;
  matchFound: { roundId: string; players: string[] } | null;
  error: string | null;
  isTimeout: boolean;
}

type MatchmakingMessage =
  | { type: 'queue_joined'; position: number; queueSize: number }
  | { type: 'queue_update'; position: number; queueSize: number }
  | { type: 'match_found'; roundId: string; players: string[] }
  | { type: 'queue_left' }
  | { type: 'queue_timeout' }
  | { type: 'queue_error'; message: string };

export function useMatchmaking() {
  const wsRef = useRef<WebSocket | null>(null);
  const [state, setState] = useState<MatchmakingState>({
    isConnected: false,
    isQueued: false,
    position: null,
    queueSize: 0,
    matchFound: null,
    error: null,
    isTimeout: false,
  });

  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      setState(prev => ({ ...prev, isConnected: true, error: null }));
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data) as MatchmakingMessage;
        
        switch (message.type) {
          case 'queue_joined':
            setState(prev => ({
              ...prev,
              isQueued: true,
              position: message.position,
              queueSize: message.queueSize,
              error: null,
              isTimeout: false,
            }));
            break;
            
          case 'queue_update':
            setState(prev => ({
              ...prev,
              position: message.position,
              queueSize: message.queueSize,
            }));
            break;
            
          case 'match_found':
            setState(prev => ({
              ...prev,
              isQueued: false,
              position: null,
              matchFound: { roundId: message.roundId, players: message.players },
            }));
            break;
            
          case 'queue_left':
            setState(prev => ({
              ...prev,
              isQueued: false,
              position: null,
              queueSize: prev.queueSize > 0 ? prev.queueSize - 1 : 0,
            }));
            break;
            
          case 'queue_timeout':
            setState(prev => ({
              ...prev,
              isQueued: false,
              position: null,
              isTimeout: true,
            }));
            break;
            
          case 'queue_error':
            setState(prev => ({
              ...prev,
              error: message.message,
            }));
            break;
        }
      } catch {
        console.error('Failed to parse matchmaking message');
      }
    };

    ws.onclose = () => {
      setState(prev => ({
        ...prev,
        isConnected: false,
        isQueued: false,
        position: null,
      }));
    };

    ws.onerror = () => {
      setState(prev => ({
        ...prev,
        error: 'Connection error',
      }));
    };

    return () => {
      ws.close();
    };
  }, []);

  const joinQueue = useCallback((walletAddress: string, tokenId: string, amount: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'queue_join',
        walletAddress,
        tokenId,
        amount,
      }));
    }
  }, []);

  const leaveQueue = useCallback((walletAddress: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'queue_leave',
        walletAddress,
      }));
      setState(prev => ({
        ...prev,
        isQueued: false,
        position: null,
      }));
    }
  }, []);

  const clearMatch = useCallback(() => {
    setState(prev => ({
      ...prev,
      matchFound: null,
    }));
  }, []);

  const clearError = useCallback(() => {
    setState(prev => ({
      ...prev,
      error: null,
      isTimeout: false,
    }));
  }, []);

  return {
    ...state,
    joinQueue,
    leaveQueue,
    clearMatch,
    clearError,
  };
}
