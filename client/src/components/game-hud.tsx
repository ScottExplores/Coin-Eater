import { Zap, Users, Clock, Coins, LogOut, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { type PlayerState } from "@shared/schema";
import { truncateAddress, calculatePayouts } from "@/lib/web3";

interface GameHUDProps {
  player: PlayerState | null;
  playersAlive: number;
  totalPlayers: number;
  totalPot: string;
  timeRemaining: number;
  roundNumber: number;
  walletAddress: string;
  onExit: () => void;
}

export function GameHUD({
  player,
  playersAlive,
  totalPlayers,
  totalPot,
  timeRemaining,
  roundNumber,
  walletAddress,
  onExit,
}: GameHUDProps) {
  const minutes = Math.floor(timeRemaining / 60);
  const seconds = timeRemaining % 60;
  const timeString = `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  const { winner: potentialWin } = calculatePayouts(totalPot);

  return (
    <>
      <div 
        className="fixed top-0 left-0 right-0 h-16 bg-background/80 backdrop-blur-md border-b border-border z-40 flex items-center justify-between px-6 gap-4"
        data-testid="game-hud-top"
      >
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-muted-foreground" />
            <span 
              className="text-2xl font-bold tabular-nums" 
              style={{ fontFamily: 'JetBrains Mono, monospace' }}
              data-testid="text-timer"
            >
              {timeString}
            </span>
          </div>
          <Badge variant="secondary" className="text-sm">
            Round #{roundNumber}
          </Badge>
          <div className="flex items-center gap-2 text-chart-4">
            <Coins className="w-4 h-4" />
            <span className="font-semibold" data-testid="text-total-pot">
              {parseFloat(totalPot).toFixed(2)} POT
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-muted-foreground" />
          <span className="text-lg font-semibold" data-testid="text-players-alive">
            {playersAlive} / {totalPlayers}
          </span>
          <span className="text-muted-foreground text-sm">alive</span>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-muted/50 rounded-lg">
            <div className="w-2 h-2 rounded-full bg-chart-2" />
            <span className="text-sm font-medium" data-testid="text-wallet-address">
              {truncateAddress(walletAddress)}
            </span>
          </div>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={onExit}
            data-testid="button-exit-game"
          >
            <LogOut className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {player && (
        <div 
          className="fixed top-24 right-6 w-64 p-4 bg-background/80 backdrop-blur-md rounded-xl border border-border z-40 space-y-4"
          data-testid="panel-player-stats"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Current Mass</span>
              <span className="text-3xl font-bold" data-testid="text-player-mass">
                {player.mass}
              </span>
            </div>
            <div 
              className="h-2 rounded-full bg-gradient-to-r from-chart-1 to-chart-3"
              style={{ width: `${Math.min(100, (player.mass / 500) * 100)}%` }}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <Zap className="w-4 h-4 text-chart-4" />
                <span className="text-sm text-muted-foreground">Energy</span>
              </div>
              <span className="font-semibold" data-testid="text-player-energy">
                {player.energy}%
              </span>
            </div>
            <Progress value={player.energy} className="h-2" />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-border">
            <span className="text-sm text-muted-foreground">Rank</span>
            <span className="font-semibold" data-testid="text-player-rank">
              #{1} of {totalPlayers}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Objects Eaten</span>
            <span className="font-semibold" data-testid="text-objects-consumed">
              {player.consumedObjects}
            </span>
          </div>

          <div className="p-3 bg-chart-2/10 rounded-lg border border-chart-2/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <Trophy className="w-4 h-4 text-chart-2" />
                <span className="text-xs text-muted-foreground">Win Potential</span>
              </div>
              <span className="font-bold text-chart-2" data-testid="text-potential-win">
                {potentialWin}
              </span>
            </div>
          </div>
        </div>
      )}

      {player && (
        <div 
          className="fixed bottom-6 left-6 p-4 bg-background/80 backdrop-blur-md rounded-xl border border-border z-40"
          data-testid="panel-energy-indicator"
        >
          <div className="flex items-center gap-3">
            <div 
              className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-bold text-white shadow-lg"
              style={{ 
                backgroundColor: player.color,
                boxShadow: `0 0 20px ${player.color}40`
              }}
            >
              {player.mass}
            </div>
            <div className="space-y-1">
              <p className="font-semibold">{player.name}</p>
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-chart-4" />
                <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-chart-4 to-chart-5 transition-all duration-300"
                    style={{ width: `${player.energy}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
