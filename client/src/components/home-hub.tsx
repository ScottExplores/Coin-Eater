import { useState } from "react";
import { 
  Gamepad2, 
  Users, 
  Zap, 
  Trophy, 
  Star, 
  Coins, 
  Gem, 
  Gift, 
  ShoppingCart,
  ChevronRight,
  LogOut,
  User,
  Copy,
  Check,
  Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription 
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { type GameMode, type PlayerInventory, LEVEL_CONFIGS, COIN_PACKAGES, promoCodeFormSchema } from "@shared/schema";
import { truncateAddress } from "@/lib/web3";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { z } from "zod";

interface HomeHubProps {
  walletAddress: string;
  inventory: PlayerInventory;
  onSelectMode: (mode: GameMode) => void;
  onOpenStore: () => void;
  onDisconnect: () => void;
  onRedeemPromo?: (code: string) => Promise<{ success: boolean; message: string }>;
  level: number;
  xp: number;
}

export function HomeHub({ 
  walletAddress, 
  inventory, 
  onSelectMode, 
  onOpenStore,
  onDisconnect,
  onRedeemPromo,
  level,
  xp
}: HomeHubProps) {
  const [copied, setCopied] = useState(false);
  const [showPromoModal, setShowPromoModal] = useState(false);
  const [showBuyCoinsModal, setShowBuyCoinsModal] = useState(false);
  const [promoStatus, setPromoStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const currentLevelConfig = LEVEL_CONFIGS.find(l => l.level === level) || LEVEL_CONFIGS[0];
  const nextLevelConfig = LEVEL_CONFIGS.find(l => l.level === level + 1);
  const xpForCurrentLevel = currentLevelConfig.xpRequired;
  const xpForNextLevel = nextLevelConfig?.xpRequired || currentLevelConfig.xpRequired;
  const xpProgress = nextLevelConfig 
    ? ((xp - xpForCurrentLevel) / (xpForNextLevel - xpForCurrentLevel)) * 100 
    : 100;

  const handleCopy = () => {
    navigator.clipboard.writeText(walletAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const promoForm = useForm<z.infer<typeof promoCodeFormSchema>>({
    resolver: zodResolver(promoCodeFormSchema),
    defaultValues: { code: "" }
  });

  const handlePromoSubmit = async (data: z.infer<typeof promoCodeFormSchema>) => {
    if (!onRedeemPromo) return;
    
    setPromoStatus(null);
    const result = await onRedeemPromo(data.code);
    setPromoStatus({ 
      type: result.success ? 'success' : 'error', 
      message: result.message 
    });
    
    if (result.success) {
      promoForm.reset();
      setTimeout(() => setShowPromoModal(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 flex flex-col bg-gradient-to-b from-background via-background to-[#0052FF]/10 overflow-y-auto">
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-sm border-b px-4 py-3">
        <div className="flex items-center justify-between gap-2 max-w-lg mx-auto">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0052FF] to-[#0BC5EA] flex items-center justify-center shrink-0">
              <User className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-sm font-medium truncate" data-testid="text-wallet-address-hub">
                  {truncateAddress(walletAddress)}
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 shrink-0"
                  onClick={handleCopy}
                  data-testid="button-copy-address-hub"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                </Button>
              </div>
              <div className="flex items-center gap-1">
                <Badge variant="secondary" className="text-xs px-1.5 py-0">
                  Lv.{level}
                </Badge>
              </div>
            </div>
          </div>
          
          <Button
            size="icon"
            variant="ghost"
            onClick={onDisconnect}
            data-testid="button-disconnect-hub"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <main className="flex-1 px-4 py-6 max-w-lg mx-auto w-full space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto w-20 h-20 rounded-full bg-gradient-to-br from-[#0052FF] to-[#0BC5EA] flex items-center justify-center shadow-lg shadow-[#0052FF]/30">
            <Coins className="w-10 h-10 text-white" />
          </div>
          <h1 
            className="text-3xl font-bold tracking-tight bg-gradient-to-r from-[#0052FF] to-[#0BC5EA] bg-clip-text text-transparent" 
            style={{ fontFamily: 'Poppins, sans-serif' }}
          >
            CoinEater
          </h1>
          <p className="text-sm text-muted-foreground">
            Eat. Grow. Dominate.
          </p>
        </div>

        <Card className="overflow-visible">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F6C851]/10 rounded-md">
                  <Coins className="w-4 h-4 text-[#F6C851]" />
                  <span className="font-semibold" data-testid="text-coins-balance">
                    {inventory.coins.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#A855F7]/10 rounded-md">
                  <Gem className="w-4 h-4 text-[#A855F7]" />
                  <span className="font-semibold" data-testid="text-gems-balance">
                    {inventory.gems}
                  </span>
                </div>
              </div>
              <Button 
                size="sm" 
                className="bg-[#0052FF]"
                onClick={() => setShowBuyCoinsModal(true)}
                data-testid="button-buy-coins"
              >
                <ShoppingCart className="w-4 h-4 mr-1" />
                Buy
              </Button>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Level {level}</span>
                <span>{xp} / {xpForNextLevel} XP</span>
              </div>
              <Progress value={xpProgress} className="h-2" />
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Card 
            className="cursor-pointer transition-transform active:scale-[0.98] border-2 border-transparent hover:border-[#0052FF]/30"
            onClick={() => onSelectMode('solo')}
            data-testid="card-mode-solo"
          >
            <CardContent className="p-4 text-center space-y-2">
              <div className="mx-auto w-12 h-12 rounded-full bg-gradient-to-br from-[#0052FF] to-[#3381FF] flex items-center justify-center">
                <Gamepad2 className="w-6 h-6 text-white" />
              </div>
              <h2 className="font-bold text-sm">Solo Play</h2>
              <p className="text-xs text-muted-foreground">
                Practice & earn coins
              </p>
              <div className="flex justify-center gap-1 flex-wrap">
                <Badge variant="outline" className="text-xs px-1.5">
                  <Zap className="w-3 h-3 mr-0.5" />
                  Instant
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card 
            className="cursor-pointer transition-transform active:scale-[0.98] border-2 border-transparent hover:border-[#0BC5EA]/30"
            onClick={() => onSelectMode('multiplayer')}
            data-testid="card-mode-multiplayer"
          >
            <CardContent className="p-4 text-center space-y-2">
              <div className="mx-auto w-12 h-12 rounded-full bg-gradient-to-br from-[#0BC5EA] to-[#12A3C0] flex items-center justify-center">
                <Users className="w-6 h-6 text-white" />
              </div>
              <h2 className="font-bold text-sm">Multiplayer</h2>
              <p className="text-xs text-muted-foreground">
                Stake & win prizes
              </p>
              <div className="flex justify-center gap-1 flex-wrap">
                <Badge variant="outline" className="text-xs px-1.5">
                  <Trophy className="w-3 h-3 mr-0.5" />
                  PvP
                </Badge>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button 
            variant="outline" 
            className="h-auto py-3 flex-col gap-1"
            onClick={onOpenStore}
            data-testid="button-open-store-hub"
          >
            <Star className="w-5 h-5 text-[#F6C851]" />
            <span className="text-sm font-medium">Store</span>
          </Button>
          
          <Button 
            variant="outline" 
            className="h-auto py-3 flex-col gap-1"
            onClick={() => setShowPromoModal(true)}
            data-testid="button-promo-code"
          >
            <Gift className="w-5 h-5 text-[#22C55E]" />
            <span className="text-sm font-medium">Promo Code</span>
          </Button>
        </div>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-sm">Your Stats</h3>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Games</span>
                <span className="font-medium" data-testid="text-stats-games">
                  {inventory.stats.gamesPlayed}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">High Score</span>
                <span className="font-medium" data-testid="text-stats-highscore">
                  {inventory.stats.highScore.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Mass Gained</span>
                <span className="font-medium" data-testid="text-stats-mass">
                  {inventory.stats.totalMassGained.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Objects</span>
                <span className="font-medium" data-testid="text-stats-objects">
                  {inventory.stats.objectsConsumed.toLocaleString()}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <p className="text-xs text-center text-muted-foreground pb-4">
          Powered by <span className="font-semibold text-[#0052FF]">Base Network</span>
        </p>
      </main>

      <Dialog open={showPromoModal} onOpenChange={setShowPromoModal}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="w-5 h-5 text-[#22C55E]" />
              Redeem Promo Code
            </DialogTitle>
            <DialogDescription>
              Enter a promo code to get bonus coins or gems
            </DialogDescription>
          </DialogHeader>
          
          <Form {...promoForm}>
            <form onSubmit={promoForm.handleSubmit(handlePromoSubmit)} className="space-y-4">
              <FormField
                control={promoForm.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input 
                        placeholder="Enter code..." 
                        className="text-center uppercase tracking-wider"
                        data-testid="input-promo-code"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              {promoStatus && (
                <div className={`text-sm text-center p-2 rounded-md ${
                  promoStatus.type === 'success' 
                    ? 'bg-[#22C55E]/10 text-[#22C55E]' 
                    : 'bg-destructive/10 text-destructive'
                }`}>
                  {promoStatus.message}
                </div>
              )}
              
              <Button 
                type="submit" 
                className="w-full bg-[#22C55E] hover:bg-[#22C55E]/90"
                disabled={promoForm.formState.isSubmitting}
                data-testid="button-submit-promo"
              >
                {promoForm.formState.isSubmitting ? "Redeeming..." : "Redeem"}
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={showBuyCoinsModal} onOpenChange={setShowBuyCoinsModal}>
        <DialogContent className="max-w-sm max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Coins className="w-5 h-5 text-[#F6C851]" />
              Buy Coins
            </DialogTitle>
            <DialogDescription>
              Purchase coins with USDC on Base
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-3">
            {COIN_PACKAGES.map((pkg) => (
              <Card 
                key={pkg.id}
                className={`cursor-pointer transition-transform active:scale-[0.98] ${
                  pkg.popular ? 'border-[#0052FF] border-2' : ''
                } ${pkg.bestValue ? 'border-[#F6C851] border-2' : ''}`}
                data-testid={`card-package-${pkg.id}`}
              >
                <CardContent className="p-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#F6C851]/10 flex items-center justify-center">
                      <Coins className="w-5 h-5 text-[#F6C851]" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">
                          {pkg.coins.toLocaleString()}
                        </span>
                        {pkg.bonusCoins > 0 && (
                          <Badge variant="secondary" className="text-xs bg-[#22C55E]/10 text-[#22C55E]">
                            <Sparkles className="w-3 h-3 mr-0.5" />
                            +{pkg.bonusCoins}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        {pkg.popular && (
                          <Badge className="text-xs bg-[#0052FF] px-1.5">Popular</Badge>
                        )}
                        {pkg.bestValue && (
                          <Badge className="text-xs bg-[#F6C851] text-black px-1.5">Best Value</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <Button 
                    size="sm"
                    className="bg-[#0052FF] shrink-0"
                    data-testid={`button-buy-package-${pkg.id}`}
                  >
                    ${pkg.priceUSD.toFixed(2)}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          
          <p className="text-xs text-center text-muted-foreground">
            Payments powered by OnchainKit on Base
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
