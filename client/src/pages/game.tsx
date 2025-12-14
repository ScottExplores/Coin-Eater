import { useState, useCallback, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAccount, useDisconnect } from "wagmi";
import { GameCanvas } from "@/components/game-canvas";
import { GameHUD } from "@/components/game-hud";
import { Leaderboard } from "@/components/leaderboard";
import { StakingModal } from "@/components/staking-modal";
import { WinnerModal } from "@/components/winner-modal";
import { WalletConnect } from "@/components/wallet-connect";
import { HomeHub } from "@/components/home-hub";
import { StoreModal } from "@/components/store-modal";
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
  type GameState,
  type GameMode,
  type StoreItem,
  type PlayerInventory
} from "@shared/schema";

const PLAYER_COLORS = [
  '#3b82f6', '#ef4444', '#22c55e', '#f59e0b', 
  '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'
];

const BOT_NAMES = [
  'CryptoKing', 'MoonWhale', 'DeFiDegen', 'TokenEater',
  'BaseChad', 'EthMaxi', 'NFTLord', 'GasSaver'
];

const WORLD_SIZE = 3000;

const DEFAULT_STORE_ITEMS: StoreItem[] = [
  {
    id: 'speed-boost-1',
    name: 'Speed Boost I',
    description: 'Move 10% faster',
    category: 'upgrade',
    price: 500,
    currency: 'coins',
    icon: 'zap',
    effect: { type: 'speed', value: 10 },
    unlocked: true,
    owned: false,
  },
  {
    id: 'speed-boost-2',
    name: 'Speed Boost II',
    description: 'Move 20% faster',
    category: 'upgrade',
    price: 1500,
    currency: 'coins',
    icon: 'zap',
    effect: { type: 'speed', value: 20 },
    unlocked: true,
    owned: false,
  },
  {
    id: 'mass-gain-1',
    name: 'Hungry I',
    description: 'Gain 15% more mass from food',
    category: 'upgrade',
    price: 750,
    currency: 'coins',
    icon: 'zap',
    effect: { type: 'mass_gain', value: 15 },
    unlocked: true,
    owned: false,
  },
  {
    id: 'skin-base-blue',
    name: 'Base Blue',
    description: 'Official Base network colors',
    category: 'skin',
    price: 1000,
    currency: 'coins',
    icon: 'palette',
    skinData: { color: '#0052FF', gradient: ['#0052FF', '#0BC5EA'], glow: true },
    unlocked: true,
    owned: false,
  },
  {
    id: 'skin-gold',
    name: 'Golden Champion',
    description: 'Show off your wealth',
    category: 'skin',
    price: 50,
    currency: 'gems',
    icon: 'palette',
    skinData: { color: '#F6C851', gradient: ['#F6C851', '#FF9500'], glow: true },
    unlocked: true,
    owned: false,
  },
  {
    id: 'powerup-shield',
    name: 'Shield',
    description: 'Protect from elimination for 5 seconds',
    category: 'powerup',
    price: 200,
    currency: 'coins',
    icon: 'rocket',
    unlocked: true,
    owned: false,
  },
];

const DEFAULT_INVENTORY: PlayerInventory = {
  walletAddress: '',
  coins: 500,
  gems: 5,
  ownedItems: [],
  equippedSkin: null,
  equippedUpgrades: [],
  level: 1,
  xp: 0,
  stats: {
    gamesPlayed: 0,
    totalMassGained: 0,
    highScore: 0,
    objectsConsumed: 0,
  },
};

function generateConsumables(count: number): ConsumableObject[] {
  const consumables: ConsumableObject[] = [];
  
  const smallCount = Math.floor(count * 0.60);
  const mediumCount = Math.floor(count * 0.25);
  const largeCount = Math.floor(count * 0.12);
  const epicCount = count - smallCount - mediumCount - largeCount;
  
  for (let i = 0; i < smallCount; i++) {
    consumables.push({
      id: `obj-small-${i}`,
      type: 'dust',
      x: Math.random() * (WORLD_SIZE - 200) + 100,
      y: Math.random() * (WORLD_SIZE - 200) + 100,
      value: 2 + Math.floor(Math.random() * 7),
      consumed: false,
    });
  }
  
  for (let i = 0; i < mediumCount; i++) {
    consumables.push({
      id: `obj-medium-${i}`,
      type: 'trash',
      x: Math.random() * (WORLD_SIZE - 200) + 100,
      y: Math.random() * (WORLD_SIZE - 200) + 100,
      value: 10 + Math.floor(Math.random() * 10),
      consumed: false,
    });
  }
  
  for (let i = 0; i < largeCount; i++) {
    consumables.push({
      id: `obj-large-${i}`,
      type: 'tree',
      x: Math.random() * (WORLD_SIZE - 200) + 100,
      y: Math.random() * (WORLD_SIZE - 200) + 100,
      value: 20 + Math.floor(Math.random() * 15),
      consumed: false,
    });
  }
  
  for (let i = 0; i < epicCount; i++) {
    consumables.push({
      id: `obj-epic-${i}`,
      type: 'tree',
      x: Math.random() * (WORLD_SIZE - 200) + 100,
      y: Math.random() * (WORLD_SIZE - 200) + 100,
      value: 35 + Math.floor(Math.random() * 20),
      consumed: false,
    });
  }
  
  return consumables;
}

function generateBots(count: number, playerColor: string): PlayerState[] {
  const availableColors = PLAYER_COLORS.filter(c => c !== playerColor);
  
  return Array.from({ length: count }, (_, i) => ({
    id: `bot-${i}`,
    walletAddress: `0x${'0'.repeat(36)}${i.toString().padStart(4, '0')}`,
    x: Math.random() * (WORLD_SIZE - 400) + 200,
    y: Math.random() * (WORLD_SIZE - 400) + 200,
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
  const { disconnect } = useDisconnect();
  
  const [demoMode, setDemoMode] = useState(false);
  const [demoAddress, setDemoAddress] = useState<string | null>(null);
  const [gameState, setGameState] = useState<'mode_select' | GameState['status']>('mode_select');
  const [gameMode, setGameMode] = useState<GameMode | null>(null);
  const [player, setPlayer] = useState<PlayerState | null>(null);
  const [players, setPlayers] = useState<PlayerState[]>([]);
  const [consumables, setConsumables] = useState<ConsumableObject[]>([]);
  const [totalPot, setTotalPot] = useState("0");
  const [timeRemaining, setTimeRemaining] = useState(180);
  const [roundNumber, setRoundNumber] = useState(1);
  const [winner, setWinner] = useState<PlayerState | null>(null);
  const [isStaking, setIsStaking] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [showStore, setShowStore] = useState(false);
  const [inventory, setInventory] = useState<PlayerInventory>(DEFAULT_INVENTORY);
  const [storeItems, setStoreItems] = useState<StoreItem[]>(DEFAULT_STORE_ITEMS);
  const [coinsEarned, setCoinsEarned] = useState(0);

  const currentRoundRef = useRef<GameRound | null>(null);
  const playerStakeRef = useRef<Stake | null>(null);
  const initialMassRef = useRef(0);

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

  const { data: walletProfile, refetch: refetchWalletProfile } = useQuery<{
    coins: number;
    gems: number;
    level: number;
    xp: number;
    ownedItems: string[];
    equippedSkin: string | null;
    equippedUpgrades: string[];
    gamesPlayed: number;
    totalMassGained: number;
    highScore: number;
    objectsConsumed: number;
  }>({
    queryKey: ['/api/wallet-profile', walletAddress],
    enabled: !!walletAddress,
  });

  useEffect(() => {
    if (walletProfile) {
      setInventory(prev => ({
        ...prev,
        walletAddress: walletAddress || '',
        coins: walletProfile.coins ?? prev.coins,
        gems: walletProfile.gems ?? prev.gems,
        level: walletProfile.level ?? prev.level,
        xp: walletProfile.xp ?? prev.xp,
        ownedItems: walletProfile.ownedItems || prev.ownedItems,
        equippedSkin: walletProfile.equippedSkin ?? prev.equippedSkin,
        equippedUpgrades: walletProfile.equippedUpgrades || prev.equippedUpgrades,
        stats: {
          gamesPlayed: walletProfile.gamesPlayed ?? prev.stats.gamesPlayed,
          totalMassGained: walletProfile.totalMassGained ?? prev.stats.totalMassGained,
          highScore: walletProfile.highScore ?? prev.stats.highScore,
          objectsConsumed: walletProfile.objectsConsumed ?? prev.stats.objectsConsumed,
        },
      }));
    }
  }, [walletProfile, walletAddress]);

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
              
              if (currentRoundRef.current && gameMode === 'multiplayer') {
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
  }, [gameState, timeRemaining, players, endRoundMutation, gameMode]);

  useEffect(() => {
    let botInterval: NodeJS.Timeout;
    if (gameState === 'playing') {
      botInterval = setInterval(() => {
        setPlayers(prevPlayers => {
          return prevPlayers.map(p => {
            if (p.id === player?.id || p.isEliminated) return p;
            
            const moveX = (Math.random() - 0.5) * 30;
            const moveY = (Math.random() - 0.5) * 30;
            const newX = Math.max(50, Math.min(WORLD_SIZE - 50, p.x + moveX));
            const newY = Math.max(50, Math.min(WORLD_SIZE - 50, p.y + moveY));
            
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

  const startSoloGame = useCallback(() => {
    if (!walletAddress) return;
    
    const playerColor = PLAYER_COLORS[0];
    const initialMass = 100;
    initialMassRef.current = initialMass;
    
    const newPlayer: PlayerState = {
      id: 'solo-player',
      walletAddress: walletAddress,
      x: WORLD_SIZE / 2,
      y: WORLD_SIZE / 2,
      mass: initialMass,
      energy: 100,
      consumedObjects: 0,
      isEliminated: false,
      color: playerColor,
      name: truncateAddress(walletAddress),
    };
    
    const bots = generateBots(7, playerColor);
    const newConsumables = generateConsumables(150);
    
    setPlayer(newPlayer);
    setPlayers([newPlayer, ...bots]);
    setConsumables(newConsumables);
    setTotalPot("0");
    setTimeRemaining(180);
    setCoinsEarned(0);
    setGameState('playing');
    
    toast({
      title: "Solo Game Started",
      description: "Grow big and earn coins!",
    });
  }, [walletAddress, toast]);

  const handleSelectMode = useCallback((mode: GameMode) => {
    setGameMode(mode);
    if (mode === 'solo') {
      startSoloGame();
    } else {
      setGameState('staking');
    }
  }, [startSoloGame]);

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
      initialMassRef.current = initialMass;
      const playerColor = PLAYER_COLORS[0];
      
      const newPlayer: PlayerState = {
        id: stakeResult.id,
        walletAddress: walletAddress,
        x: WORLD_SIZE / 2,
        y: WORLD_SIZE / 2,
        mass: initialMass,
        energy: 100,
        consumedObjects: 0,
        isEliminated: false,
        color: playerColor,
        name: truncateAddress(walletAddress),
      };
      
      const bots = generateBots(5, playerColor);
      const newConsumables = generateConsumables(150);
      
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

    if (gameMode === 'solo') {
      setCoinsEarned(prev => prev + Math.floor(value * 0.5));
    }
  }, [player?.id, gameMode]);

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

    if (gameMode === 'solo') {
      setCoinsEarned(prev => prev + Math.floor(massGain * 2));
    }
    
    const alivePlayers = players.filter(p => !p.isEliminated && p.id !== playerId);
    if (alivePlayers.length === 1) {
      const gameWinner = alivePlayers[0];
      setWinner(gameWinner);
      setGameState('ended');
      
      if (currentRoundRef.current && gameMode === 'multiplayer') {
        endRoundMutation.mutate({
          roundId: currentRoundRef.current.id,
          winnerId: gameWinner.id,
        });
      }
    }
  }, [players, player?.id, toast, endRoundMutation, gameMode]);

  const handleClaimPrize = useCallback(async () => {
    setIsClaiming(true);
    
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      if (gameMode === 'solo' && player) {
        const massGained = player.mass - initialMassRef.current;
        const bonusCoins = winner?.id === player.id ? 500 : 100;
        const totalCoins = coinsEarned + bonusCoins;
        
        setInventory(prev => ({
          ...prev,
          coins: prev.coins + totalCoins,
          stats: {
            ...prev.stats,
            gamesPlayed: prev.stats.gamesPlayed + 1,
            totalMassGained: prev.stats.totalMassGained + massGained,
            highScore: Math.max(prev.stats.highScore, player.mass),
            objectsConsumed: prev.stats.objectsConsumed + player.consumedObjects,
          },
        }));
        
        toast({
          title: "Coins Earned!",
          description: `+${totalCoins} coins added to your wallet`,
        });
      } else {
        toast({
          title: "Prize Claimed!",
          description: "Tokens have been transferred to your wallet",
        });
      }
    } catch {
      toast({
        title: "Claim Failed",
        description: "Could not complete the claim transaction",
        variant: "destructive",
      });
    } finally {
      setIsClaiming(false);
    }
  }, [toast, gameMode, player, winner, coinsEarned]);

  const handlePlayAgain = useCallback(() => {
    setGameState('mode_select');
    setGameMode(null);
    setPlayer(null);
    setPlayers([]);
    setConsumables([]);
    setWinner(null);
    setTotalPot("0");
    setTimeRemaining(180);
    setRoundNumber(prev => prev + 1);
    setCoinsEarned(0);
    currentRoundRef.current = null;
    playerStakeRef.current = null;
    queryClient.invalidateQueries({ queryKey: ['/api/rounds/current'] });
  }, []);

  const handleExit = useCallback(() => {
    if (gameState === 'playing' && gameMode === 'multiplayer') {
      const confirmed = window.confirm('Are you sure? You will forfeit your stake!');
      if (!confirmed) return;
    }
    handlePlayAgain();
  }, [gameState, gameMode, handlePlayAgain]);

  const handlePurchase = useCallback(async (itemId: string) => {
    const item = storeItems.find(i => i.id === itemId);
    if (!item || !walletAddress) return;
    
    const canAfford = item.currency === 'coins' 
      ? inventory.coins >= item.price 
      : inventory.gems >= item.price;
    
    if (!canAfford) {
      toast({
        title: "Not Enough Funds",
        description: `You need more ${item.currency} to purchase this item`,
        variant: "destructive",
      });
      return;
    }
    
    try {
      const coinsToSpend = item.currency === 'coins' ? item.price : 0;
      const gemsToSpend = item.currency === 'gems' ? item.price : 0;
      
      await apiRequest('POST', `/api/wallet-profile/${walletAddress}/spend`, {
        coins: coinsToSpend,
        gems: gemsToSpend,
      });
      
      const newOwnedItems = [...inventory.ownedItems, itemId];
      await apiRequest('PATCH', `/api/wallet-profile/${walletAddress}`, {
        ownedItems: newOwnedItems,
      });
      
      setInventory(prev => ({
        ...prev,
        coins: prev.coins - coinsToSpend,
        gems: prev.gems - gemsToSpend,
        ownedItems: newOwnedItems,
      }));
      
      setStoreItems(prev => prev.map(i => 
        i.id === itemId ? { ...i, owned: true } : i
      ));
      
      toast({
        title: "Purchase Complete!",
        description: `You bought ${item.name}`,
      });
      
      refetchWalletProfile();
    } catch (error) {
      toast({
        title: "Purchase Failed",
        description: "Could not complete the purchase",
        variant: "destructive",
      });
    }
  }, [storeItems, inventory, toast, walletAddress, refetchWalletProfile]);

  const handleEquip = useCallback(async (itemId: string) => {
    const item = storeItems.find(i => i.id === itemId);
    if (!item || !walletAddress) return;
    
    let updates: { equippedSkin?: string; equippedUpgrades?: string[] } = {};
    
    if (item.category === 'skin') {
      updates = { equippedSkin: itemId };
      setInventory(prev => ({
        ...prev,
        equippedSkin: itemId,
      }));
    } else if (item.category === 'upgrade') {
      const newUpgrades = [...inventory.equippedUpgrades.filter(id => id !== itemId), itemId];
      updates = { equippedUpgrades: newUpgrades };
      setInventory(prev => ({
        ...prev,
        equippedUpgrades: newUpgrades,
      }));
    }
    
    try {
      await apiRequest('PATCH', `/api/wallet-profile/${walletAddress}`, updates);
      refetchWalletProfile();
    } catch (error) {
      console.error('Failed to save equipped item:', error);
    }
    
    toast({
      title: "Item Equipped",
      description: `${item.name} is now active`,
    });
  }, [storeItems, toast, walletAddress, inventory.equippedUpgrades, refetchWalletProfile]);

  const handleRedeemPromo = useCallback(async (code: string): Promise<{ success: boolean; message: string }> => {
    if (!walletAddress) {
      const msg = "Wallet not connected";
      toast({ title: "Error", description: msg, variant: "destructive" });
      return { success: false, message: msg };
    }
    
    try {
      const response = await apiRequest('POST', '/api/promo-codes/redeem', {
        walletAddress,
        code,
      });
      const result = await response.json();
      
      if (result.success) {
        refetchWalletProfile();
        toast({
          title: "Promo Code Redeemed!",
          description: result.message,
        });
      } else {
        toast({
          title: "Promo Code Failed",
          description: result.message || "Invalid promo code",
          variant: "destructive",
        });
      }
      
      return result;
    } catch (error) {
      const msg = "Failed to redeem promo code. Please try again.";
      toast({ title: "Error", description: msg, variant: "destructive" });
      return { success: false, message: msg };
    }
  }, [walletAddress, toast, refetchWalletProfile]);

  if (!walletConnected) {
    return <WalletConnect onConnected={() => {}} onEnableDemoMode={enableDemoMode} />;
  }

  return (
    <div className="min-h-screen bg-background overflow-hidden">
      {gameState === 'mode_select' && walletAddress && (
        <HomeHub
          walletAddress={walletAddress}
          inventory={inventory}
          onSelectMode={handleSelectMode}
          onOpenStore={() => setShowStore(true)}
          onDisconnect={() => {
            if (demoMode) {
              exitDemoMode();
            } else {
              disconnect();
            }
          }}
          onRedeemPromo={handleRedeemPromo}
          level={inventory.level}
          xp={inventory.xp}
        />
      )}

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
            totalPot={gameMode === 'solo' ? `${coinsEarned} coins` : totalPot}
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
          totalPot={gameMode === 'solo' ? `${coinsEarned} coins earned!` : totalPot}
          isCurrentPlayer={winner.id === player?.id}
          onClaimPrize={handleClaimPrize}
          onPlayAgain={handlePlayAgain}
          isClaimLoading={isClaiming}
        />
      )}

      <StoreModal
        isOpen={showStore}
        onClose={() => setShowStore(false)}
        inventory={inventory}
        storeItems={storeItems}
        onPurchase={handlePurchase}
        onEquip={handleEquip}
      />
    </div>
  );
}
