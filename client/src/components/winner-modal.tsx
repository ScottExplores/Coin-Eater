import { Trophy, Coins, ArrowRight, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { type PlayerState } from "@shared/schema";
import { calculatePayouts, truncateAddress } from "@/lib/web3";

interface WinnerModalProps {
  winner: PlayerState;
  totalPot: string;
  isCurrentPlayer: boolean;
  onClaimPrize: () => void;
  onPlayAgain: () => void;
  isClaimLoading?: boolean;
}

export function WinnerModal({
  winner,
  totalPot,
  isCurrentPlayer,
  onClaimPrize,
  onPlayAgain,
  isClaimLoading,
}: WinnerModalProps) {
  const { winner: prizeAmount, treasury } = calculatePayouts(totalPot);

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-background/90 backdrop-blur-md z-50">
      <Card className="w-full max-w-lg mx-4 shadow-2xl border-2 border-chart-4/30 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-chart-4/10 to-transparent pointer-events-none" />
        
        <CardHeader className="text-center pb-6 pt-8 relative">
          <div className="mx-auto relative">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-chart-4 to-chart-5 flex items-center justify-center shadow-2xl">
              <Trophy className="w-12 h-12 text-white" />
            </div>
            <Sparkles className="absolute -top-2 -right-2 w-8 h-8 text-chart-4 animate-pulse" />
            <Sparkles className="absolute -bottom-1 -left-3 w-6 h-6 text-chart-5 animate-pulse delay-100" />
          </div>
          
          <div className="mt-6 space-y-2">
            {isCurrentPlayer ? (
              <>
                <h1 className="text-4xl font-bold tracking-tight" style={{ fontFamily: 'Poppins, sans-serif' }}>
                  Victory!
                </h1>
                <p className="text-muted-foreground">
                  You are the last one standing!
                </p>
              </>
            ) : (
              <>
                <h1 className="text-3xl font-bold tracking-tight" style={{ fontFamily: 'Poppins, sans-serif' }}>
                  Game Over
                </h1>
                <p className="text-muted-foreground">
                  Better luck next time!
                </p>
              </>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-6 pb-8 relative">
          <div className="p-4 bg-muted/50 rounded-xl space-y-4">
            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold text-white shadow-lg"
                style={{ backgroundColor: winner.color }}
              >
                {winner.mass}
              </div>
              <div>
                <p className="font-semibold text-lg">{winner.name}</p>
                <p className="text-sm text-muted-foreground">
                  {truncateAddress(winner.walletAddress)}
                </p>
              </div>
              <Badge className="ml-auto" variant="secondary">
                Winner
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="text-center p-3 bg-background/50 rounded-lg">
                <p className="text-xs text-muted-foreground mb-1">Final Mass</p>
                <p className="text-xl font-bold">{winner.mass}</p>
              </div>
              <div className="text-center p-3 bg-background/50 rounded-lg">
                <p className="text-xs text-muted-foreground mb-1">Objects Eaten</p>
                <p className="text-xl font-bold">{winner.consumedObjects}</p>
              </div>
            </div>
          </div>

          <div className="text-center space-y-2">
            <p className="text-sm text-muted-foreground">Prize Pool</p>
            <div className="flex items-center justify-center gap-2">
              <Coins className="w-8 h-8 text-chart-4" />
              <span 
                className="text-5xl font-bold bg-gradient-to-r from-chart-4 to-chart-5 bg-clip-text text-transparent"
                style={{ fontFamily: 'Poppins, sans-serif' }}
                data-testid="text-prize-amount"
              >
                {prizeAmount}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              (10% treasury fee: {treasury})
            </p>
          </div>

          {isCurrentPlayer ? (
            <Button
              size="lg"
              className="w-full h-16 text-lg font-semibold rounded-xl bg-gradient-to-r from-chart-4 to-chart-5"
              onClick={onClaimPrize}
              disabled={isClaimLoading}
              data-testid="button-claim-prize"
            >
              {isClaimLoading ? (
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Claiming...
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5" />
                  Claim Prize
                  <ArrowRight className="w-5 h-5" />
                </div>
              )}
            </Button>
          ) : (
            <div className="text-center p-4 bg-muted/30 rounded-xl">
              <p className="text-muted-foreground">
                You were eliminated. Try again?
              </p>
            </div>
          )}

          <Button
            variant="outline"
            size="lg"
            className="w-full h-12 rounded-xl"
            onClick={onPlayAgain}
            data-testid="button-play-again"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            Play Again
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
