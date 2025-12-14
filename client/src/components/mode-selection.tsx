import { Gamepad2, Users, Zap, Trophy, Star, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { type GameMode } from "@shared/schema";

interface ModeSelectionProps {
  walletAddress: string;
  playerCoins: number;
  onSelectMode: (mode: GameMode) => void;
  onOpenStore: () => void;
}

export function ModeSelection({ walletAddress, playerCoins, onSelectMode, onOpenStore }: ModeSelectionProps) {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-gradient-to-br from-[#0052FF]/20 via-background to-[#0BC5EA]/20 z-50">
      <div className="w-full max-w-2xl mx-4 space-y-6">
        <div className="text-center space-y-4">
          <div className="mx-auto w-24 h-24 rounded-full bg-gradient-to-br from-[#0052FF] to-[#0BC5EA] flex items-center justify-center shadow-lg shadow-[#0052FF]/30">
            <Coins className="w-12 h-12 text-white" />
          </div>
          <div>
            <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-[#0052FF] to-[#0BC5EA] bg-clip-text text-transparent" style={{ fontFamily: 'Poppins, sans-serif' }}>
              CoinEater
            </h1>
            <p className="text-muted-foreground mt-2">
              Eat. Grow. Dominate.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-4">
          <Badge variant="secondary" className="text-sm px-3 py-1">
            <Coins className="w-4 h-4 mr-1 text-[#F6C851]" />
            {playerCoins.toLocaleString()} Coins
          </Badge>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={onOpenStore}
            data-testid="button-open-store"
          >
            <Star className="w-4 h-4 mr-1" />
            Store
          </Button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <Card 
            className="cursor-pointer transition-all hover:scale-[1.02] hover:shadow-lg hover:shadow-[#0052FF]/20 border-2 hover:border-[#0052FF]/50"
            onClick={() => onSelectMode('solo')}
            data-testid="card-mode-solo"
          >
            <CardHeader className="text-center pb-2">
              <div className="mx-auto w-16 h-16 rounded-full bg-gradient-to-br from-[#0052FF] to-[#3381FF] flex items-center justify-center mb-3">
                <Gamepad2 className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-xl font-bold">Solo Play</h2>
            </CardHeader>
            <CardContent className="text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                Practice and earn coins without waiting. Play at your own pace!
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Badge variant="outline" className="text-xs">
                  <Zap className="w-3 h-3 mr-1" />
                  Instant Start
                </Badge>
                <Badge variant="outline" className="text-xs">
                  <Coins className="w-3 h-3 mr-1" />
                  Earn Coins
                </Badge>
              </div>
              <Button className="w-full bg-[#0052FF] hover:bg-[#0052FF]/90" data-testid="button-start-solo">
                Play Solo
              </Button>
            </CardContent>
          </Card>

          <Card 
            className="cursor-pointer transition-all hover:scale-[1.02] hover:shadow-lg hover:shadow-[#0BC5EA]/20 border-2 hover:border-[#0BC5EA]/50"
            onClick={() => onSelectMode('multiplayer')}
            data-testid="card-mode-multiplayer"
          >
            <CardHeader className="text-center pb-2">
              <div className="mx-auto w-16 h-16 rounded-full bg-gradient-to-br from-[#0BC5EA] to-[#12A3C0] flex items-center justify-center mb-3">
                <Users className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-xl font-bold">Multiplayer</h2>
            </CardHeader>
            <CardContent className="text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                Stake tokens to compete! Winner takes 90% of the pot.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Badge variant="outline" className="text-xs">
                  <Trophy className="w-3 h-3 mr-1" />
                  Win Prizes
                </Badge>
                <Badge variant="outline" className="text-xs">
                  <Users className="w-3 h-3 mr-1" />
                  PvP Battle
                </Badge>
              </div>
              <Button 
                variant="outline" 
                className="w-full border-[#0BC5EA] text-[#0BC5EA] hover:bg-[#0BC5EA]/10"
                data-testid="button-start-multiplayer"
              >
                Enter Arena
              </Button>
            </CardContent>
          </Card>
        </div>

        <p className="text-xs text-center text-muted-foreground">
          Powered by <span className="font-semibold text-[#0052FF]">Base Network</span>
        </p>
      </div>
    </div>
  );
}
