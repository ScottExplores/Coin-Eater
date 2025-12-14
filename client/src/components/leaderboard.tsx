import { Trophy, Skull } from "lucide-react";
import { Avatar } from "@coinbase/onchainkit/identity";
import { baseSepolia } from "viem/chains";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { type PlayerState } from "@shared/schema";
import { truncateAddress } from "@/lib/web3";

interface LeaderboardProps {
  players: PlayerState[];
  currentPlayerId: string;
}

export function Leaderboard({ players, currentPlayerId }: LeaderboardProps) {
  const sortedPlayers = [...players].sort((a, b) => {
    if (a.isEliminated && !b.isEliminated) return 1;
    if (!a.isEliminated && b.isEliminated) return -1;
    return b.mass - a.mass;
  });

  const getRankIcon = (index: number) => {
    if (index === 0) return <Trophy className="w-4 h-4 text-chart-4" />;
    if (index === 1) return <span className="text-sm font-bold text-muted-foreground">2</span>;
    if (index === 2) return <span className="text-sm font-bold text-muted-foreground">3</span>;
    return <span className="text-sm text-muted-foreground">{index + 1}</span>;
  };

  return (
    <Card 
      className="fixed top-24 right-6 w-64 bg-background/80 backdrop-blur-md z-30 hidden lg:block"
      data-testid="panel-leaderboard"
    >
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Trophy className="w-4 h-4 text-chart-4" />
          Leaderboard
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-64">
          <div className="space-y-1 p-3 pt-0">
            {sortedPlayers.map((player, index) => {
              const isCurrentPlayer = player.id === currentPlayerId;
              const isEliminated = player.isEliminated;

              return (
                <div
                  key={player.id}
                  className={`
                    flex items-center justify-between gap-2 p-2 rounded-lg transition-colors
                    ${isCurrentPlayer ? "bg-primary/10 border border-primary/20" : ""}
                    ${isEliminated ? "opacity-50" : ""}
                  `}
                  data-testid={`leaderboard-player-${player.id}`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 flex items-center justify-center">
                      {isEliminated ? (
                        <Skull className="w-4 h-4 text-destructive" />
                      ) : (
                        getRankIcon(index)
                      )}
                    </div>
                    {player.walletAddress.startsWith('0x') && !player.walletAddress.includes('0000000') ? (
                      <div className="w-5 h-5 rounded-full overflow-hidden flex-shrink-0">
                        <Avatar 
                          address={player.walletAddress as `0x${string}`} 
                          chain={baseSepolia}
                          className="w-full h-full"
                        />
                      </div>
                    ) : (
                      <div
                        className="w-4 h-4 rounded-full flex-shrink-0"
                        style={{ backgroundColor: player.color }}
                      />
                    )}
                    <span 
                      className={`text-sm truncate ${isCurrentPlayer ? "font-semibold" : ""}`}
                    >
                      {player.name || truncateAddress(player.walletAddress)}
                    </span>
                  </div>
                  <Badge 
                    variant={isEliminated ? "secondary" : "outline"} 
                    className="text-xs tabular-nums flex-shrink-0"
                  >
                    {player.mass}
                  </Badge>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
