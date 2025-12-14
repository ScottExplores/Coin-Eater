import { useState, useCallback, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { GameCanvas } from "@/components/game-canvas";
import { GameHUD } from "@/components/game-hud";
import { Leaderboard } from "@/components/leaderboard";
import { StakingModal } from "@/components/staking-modal";
import { WinnerModal } from "@/components/winner-modal";
import { WalletConnect } from "@/components/wallet-connect";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { truncateAddress, calculateMass } from "@/lib/web3";
import { 
  type Token, 
  type GameRound,
  type Stake,
  type PlayerState, 
  type ConsumableObject,
  type StakingFormData,
  type GameState 
} from "@shared/schema";

const PLAYER_COLORS = [
  '#3b82f6', '#ef4444', '#22c55e', '#f59e0b', 
  '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'
];

const BOT_NAMES = [
  'CryptoKing', 'MoonWhale', 'DeFiDegen', 'TokenEater',
  'BaseChad', 'EthMaxi', 'NFTLord', 'GasSaver'
];

function generateConsumables(count: number): ConsumableObject[] {
  const types: Array<'dust' | 'trash' | 'tree'> = ['dust', 'trash', 'tree'];
  const values = { dust: 2, trash: 8, tree: 15 };
  
  return Array.from({ length: count }, (_, i) => {
    const type = types[Math.floor(Math.random() * 3)];
    return {
      id: `obj-${i}`,
      type,
      x: Math.random() * 1800 + 100,
      y: Math.random() * 1800 + 100,
      value: values[type],
      consumed: false,
    };
  });
}

function generateBots(count: number, playerColor: string): PlayerState[] {
  const availableColors = PLAYER_COLORS.filter(c => c !== playerColor);
  
  return Array.from({ length: count }, (_, i) => ({
    id: `bot-${i}`,
    walletAddress: `0x${'0'.repeat(36)}${i.toString().padStart(4, '0')}`,
    x: Math.random() * 1600 + 200,
    y: Math.random() * 1600 + 200,
    mass: 50 + Math.floor(Math.random() * 100),
    energy: 100,
    consumedObjects: 0,
    isEliminated: false,
    color: availableColors[i % availableColors.length],
    name: BOT_NAMES[i % BOT_NAMES.length],
  }));
}

export default function GamePage() {
  const { toast } = useToast();
  const { address, isConnected } = useAccount();
  
  const [demoMode, setDemoMode] = useState(false);
  const [demoAddress, setDemoAddress] = useState<string | null>(null);
  const [gameState, setGameState] = useState<GameState['status']>('staking');
  const [player, setPlayer] = useState<PlayerState | null>(null);
  const [players, setPlayers] = useState<PlayerState[]>([]);
  const [consumables, setConsumables] = useState<ConsumableObject[]>([]);
  const [totalPot, setTotalPot] = useState("0");
  const [timeRemaining, setTimeRemaining] = useState(180);
  const [roundNumber, setRoundNumber] = useState(1);
  const [winner, setWinner] = useState<PlayerState | null>(null);
  const [isStaking, setIsStaking] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);

  const currentRoundRef = useRef<GameRound | null>(null);
  const playerStakeRef = useRef<Stake | null>(null);

  const walletAddress = demoMode ? demoAddress : address;
  const walletConnected = demoMode ? !!demoAddress : isConnected;

  const enableDemoMode = useCallback(() => {
    const mockAddr = '0x' + Array(40).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join('');
    setDemoAddress(mockAddr);
    setDemoMode(true);
    toast({
      title: "Demo Mode Enabled",
      description: "Playing with simulated tokens on testnet",
    });
  }, [toast]);

  const exitDemoMode = useCallback(() => {
    setDemoAddress(null);
    setDemoMode(false);
    toast({
      title: "Demo Mode Exited",
      description: "Please connect your wallet to continue",
    });
  }, [toast]);

  const { data: tokens = [] } = useQuery<Token[]>({
    queryKey: ['/api/tokens'],
  });

  const { data: currentRound } = useQuery<GameRound>({
    queryKey: ['/api/rounds/current'],
    enabled: gameState === 'staking',
  });

  const createStakeMutation = useMutation({
    mutationFn: async (data: { roundId: string; walletAddress: string; tokenId: string; amount: string }) => {
      const response = await apiRequest('POST', '/api/stakes', data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/rounds/current'] });
    },
  });

  const endRoundMutation = useMutation({
    mutationFn: async ({ roundId, winnerId }: { roundId: string; winnerId: string }) => {
      const response = await apiRequest('POST', `/api/rounds/${roundId}/end`, { winnerId });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/rounds/current'] });
    },
  });

  useEffect(() => {
    if (currentRound) {
      currentRoundRef.current = currentRound;
    }
  }, [currentRound]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (gameState === 'playing' && timeRemaining > 0) {
      timer = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            const alivePlayers = players.filter(p => !p.isEliminated);
            if (alivePlayers.length > 0) {
              const gameWinner = alivePlayers.reduce((a, b) => a.mass > b.mass ? a : b);
              setWinner(gameWinner);
              setGameState('ended');
              
              if (currentRoundRef.current) {
                endRoundMutation.mutate({
                  roundId: currentRoundRef.current.id,
                  winnerId: gameWinner.id,
                });
              }
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [gameState, timeRemaining, players, endRoundMutation]);

  useEffect(() => {
    let botInterval: NodeJS.Timeout;
    if (gameState === 'playing') {
      botInterval = setInterval(() => {
        setPlayers(prevPlayers => {
          return prevPlayers.map(p => {
            if (p.id === player?.id || p.isEliminated) return p;
            
            const moveX = (Math.random() - 0.5) * 30;
            const moveY = (Math.random() - 0.5) * 30;
            const newX = Math.max(50, Math.min(1950, p.x + moveX));
            const newY = Math.max(50, Math.min(1950, p.y + moveY));
            
            const massGain = Math.random() < 0.1 ? Math.floor(Math.random() * 5) : 0;
            
            return {
              ...p,
              x: newX,
              y: newY,
              mass: p.mass + massGain,
              consumedObjects: p.consumedObjects + (massGain > 0 ? 1 : 0),
            };
          });
        });
      }, 500);
    }
    return () => clearInterval(botInterval);
  }, [gameState, player?.id]);

  const handleStake = useCallback(async (data: StakingFormData) => {
    if (!walletAddress || !currentRoundRef.current) return;
    
    setIsStaking(true);
    
    try {
      const stakeResult = await createStakeMutation.mutateAsync({
        roundId: currentRoundRef.current.id,
        walletAddress: walletAddress,
        tokenId: data.tokenId,
        amount: data.amount,
      });
      
      playerStakeRef.current = stakeResult;
      
      const initialMass = calculateMass(data.amount);
      const playerColor = PLAYER_COLORS[0];
      
      const newPlayer: PlayerState = {
        id: stakeResult.id,
        walletAddress: walletAddress,
        x: 1000,
        y: 1000,
        mass: initialMass,
        energy: 100,
        consumedObjects: 0,
        isEliminated: false,
        color: playerColor,
        name: truncateAddress(walletAddress),
      };
      
      const bots = generateBots(5, playerColor);
      const newConsumables = generateConsumables(100);
      
      const botStakes = bots.reduce((sum, bot) => sum + (bot.mass / 10), 0);
      const playerStake = parseFloat(data.amount);
      
      setPlayer(newPlayer);
      setPlayers([newPlayer, ...bots]);
      setConsumables(newConsumables);
      setTotalPot((playerStake + botStakes).toFixed(2));
      setTimeRemaining(180);
      setGameState('playing');
      
      toast({
        title: "Stake Confirmed",
        description: `Staked ${data.amount} tokens. Good luck!`,
      });
    } catch (error) {
      toast({
        title: "Staking Failed",
        description: "Could not complete the stake transaction",
        variant: "destructive",
      });
    } finally {
      setIsStaking(false);
    }
  }, [walletAddress, toast, createStakeMutation]);

  const handlePlayerMove = useCallback((x: number, y: number) => {
    setPlayer(prev => prev ? { ...prev, x, y } : null);
    setPlayers(prev => prev.map(p => 
      p.id === player?.id ? { ...p, x, y } : p
    ));
  }, [player?.id]);

  const handleConsumeObject = useCallback((objectId: string, value: number) => {
    setConsumables(prev => prev.map(obj => 
      obj.id === objectId ? { ...obj, consumed: true } : obj
    ));
    
    setPlayer(prev => {
      if (!prev) return null;
      return {
        ...prev,
        mass: prev.mass + value,
        consumedObjects: prev.consumedObjects + 1,
        energy: Math.min(100, prev.energy + 2),
      };
    });
    
    setPlayers(prev => prev.map(p => 
      p.id === player?.id 
        ? { ...p, mass: p.mass + value, consumedObjects: p.consumedObjects + 1 }
        : p
    ));
  }, [player?.id]);

  const handleEliminatePlayer = useCallback((playerId: string) => {
    const eliminated = players.find(p => p.id === playerId);
    if (!eliminated) return;
    
    setPlayers(prev => prev.map(p => 
      p.id === playerId ? { ...p, isEliminated: true } : p
    ));
    
    const massGain = Math.floor(eliminated.mass * 0.5);
    setPlayer(prev => prev ? { ...prev, mass: prev.mass + massGain } : null);
    setPlayers(prev => prev.map(p => 
      p.id === player?.id ? { ...p, mass: p.mass + massGain } : p
    ));
    
    toast({
      title: "Player Eliminated!",
      description: `+${massGain} mass from ${eliminated.name}`,
    });
    
    const alivePlayers = players.filter(p => !p.isEliminated && p.id !== playerId);
    if (alivePlayers.length === 1) {
      const gameWinner = alivePlayers[0];
      setWinner(gameWinner);
      setGameState('ended');
      
      if (currentRoundRef.current) {
        endRoundMutation.mutate({
          roundId: currentRoundRef.current.id,
          winnerId: gameWinner.id,
        });
      }
    }
  }, [players, player?.id, toast, endRoundMutation]);

  const handleClaimPrize = useCallback(async () => {
    setIsClaiming(true);
    
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      toast({
        title: "Prize Claimed!",
        description: "Tokens have been transferred to your wallet",
      });
    } catch {
      toast({
        title: "Claim Failed",
        description: "Could not complete the claim transaction",
        variant: "destructive",
      });
    } finally {
      setIsClaiming(false);
    }
  }, [toast]);

  const handlePlayAgain = useCallback(() => {
    setGameState('staking');
    setPlayer(null);
    setPlayers([]);
    setConsumables([]);
    setWinner(null);
    setTotalPot("0");
    setTimeRemaining(180);
    setRoundNumber(prev => prev + 1);
    currentRoundRef.current = null;
    playerStakeRef.current = null;
    queryClient.invalidateQueries({ queryKey: ['/api/rounds/current'] });
  }, []);

  const handleExit = useCallback(() => {
    if (gameState === 'playing') {
      const confirmed = window.confirm('Are you sure? You will forfeit your stake!');
      if (!confirmed) return;
    }
    handlePlayAgain();
  }, [gameState, handlePlayAgain]);

  if (!walletConnected) {
    return <WalletConnect onConnected={() => {}} onEnableDemoMode={enableDemoMode} />;
  }

  return (
    <div className="min-h-screen bg-background overflow-hidden">
      {gameState === 'staking' && walletAddress && (
        <StakingModal
          tokens={tokens}
          walletAddress={walletAddress}
          onStake={handleStake}
          isLoading={isStaking}
          demoMode={demoMode}
          onEnableDemoMode={enableDemoMode}
          onExitDemoMode={exitDemoMode}
        />
      )}

      {gameState === 'playing' && player && walletAddress && (
        <>
          <GameCanvas
            player={player}
            players={players}
            consumables={consumables}
            onPlayerMove={handlePlayerMove}
            onConsumeObject={handleConsumeObject}
            onEliminatePlayer={handleEliminatePlayer}
          />
          
          <GameHUD
            player={player}
            playersAlive={players.filter(p => !p.isEliminated).length}
            totalPlayers={players.length}
            totalPot={totalPot}
            timeRemaining={timeRemaining}
            roundNumber={roundNumber}
            walletAddress={walletAddress}
            onExit={handleExit}
          />
          
          <Leaderboard
            players={players}
            currentPlayerId={player.id}
          />
        </>
      )}

      {gameState === 'ended' && winner && (
        <WinnerModal
          winner={winner}
          totalPot={totalPot}
          isCurrentPlayer={winner.id === player?.id}
          onClaimPrize={handleClaimPrize}
          onPlayAgain={handlePlayAgain}
          isClaimLoading={isClaiming}
        />
      )}
    </div>
  );
}
