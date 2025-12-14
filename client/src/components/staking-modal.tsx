import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Wallet, Coins, Zap, Check, TestTube } from "lucide-react";
import { Avatar, Name } from "@coinbase/onchainkit/identity";
import { baseSepolia } from "viem/chains";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { type Token, stakingFormSchema, type StakingFormData } from "@shared/schema";
import { calculateMass, truncateAddress } from "@/lib/web3";

interface StakingModalProps {
  tokens: Token[];
  walletAddress: string;
  onStake: (data: StakingFormData) => void;
  isLoading?: boolean;
  demoMode?: boolean;
  onEnableDemoMode?: () => void;
  onExitDemoMode?: () => void;
}

export function StakingModal({ tokens, walletAddress, onStake, isLoading, demoMode, onEnableDemoMode, onExitDemoMode }: StakingModalProps) {
  const form = useForm<StakingFormData>({
    resolver: zodResolver(stakingFormSchema),
    defaultValues: {
      tokenId: "",
      amount: "",
    },
  });

  const watchedAmount = form.watch("amount");
  const estimatedMass = calculateMass(watchedAmount || "0");
  const selectedTokenId = form.watch("tokenId");
  const selectedToken = tokens.find((t) => t.id === selectedTokenId);

  const handleMaxClick = () => {
    form.setValue("amount", "100");
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm z-50">
      <Card className="w-full max-w-md mx-4 shadow-2xl border-2 border-primary/20">
        <CardHeader className="text-center pb-4 space-y-4">
          <div className="mx-auto w-20 h-20 rounded-full bg-gradient-to-br from-primary to-chart-4 flex items-center justify-center shadow-lg">
            <Coins className="w-10 h-10 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight" style={{ fontFamily: 'Poppins, sans-serif' }}>
              CoinEater
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Stake to play. Eat to grow. Survive to win.
            </p>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          <div 
            className="flex items-center gap-2 px-3 py-2 bg-chart-2/10 rounded-lg border border-chart-2/20"
            data-testid="status-wallet-connected"
          >
            <div className="w-2 h-2 rounded-full bg-chart-2 animate-pulse" />
            {!demoMode && walletAddress.startsWith('0x') ? (
              <>
                <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0">
                  <Avatar 
                    address={walletAddress as `0x${string}`} 
                    chain={baseSepolia}
                    className="w-full h-full"
                  />
                </div>
                <Name 
                  address={walletAddress as `0x${string}`} 
                  chain={baseSepolia}
                  className="text-sm font-medium text-chart-2"
                />
              </>
            ) : (
              <>
                <Wallet className="w-4 h-4 text-chart-2" />
                <span className="text-sm font-medium text-chart-2" data-testid="text-wallet-address-staking">
                  {truncateAddress(walletAddress)}
                </span>
              </>
            )}
            {demoMode && (
              <Badge variant="secondary" className="ml-auto">
                <TestTube className="w-3 h-3 mr-1" />
                Demo
              </Badge>
            )}
            {!demoMode && <Check className="w-4 h-4 text-chart-2 ml-auto" />}
          </div>

          {demoMode && onExitDemoMode && (
            <Button
              variant="outline"
              size="sm"
              onClick={onExitDemoMode}
              className="w-full"
              data-testid="button-exit-demo"
            >
              Connect Real Wallet
            </Button>
          )}

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onStake)} className="space-y-6">
              <FormField
                control={form.control}
                name="tokenId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">Select Creator Coin</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger 
                          className="h-12" 
                          data-testid="select-token"
                        >
                          <SelectValue placeholder="Choose a token to stake" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {tokens.map((token) => (
                          <SelectItem key={token.id} value={token.id}>
                            <div className="flex items-center gap-3">
                              {token.logoUrl ? (
                                <img 
                                  src={token.logoUrl} 
                                  alt={token.symbol}
                                  className="w-6 h-6 rounded-full object-cover"
                                />
                              ) : (
                                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-primary to-chart-3 flex items-center justify-center text-xs font-bold text-primary-foreground">
                                  {token.symbol.charAt(0)}
                                </div>
                              )}
                              <span className="font-medium">{token.name}</span>
                              <span className="text-muted-foreground text-sm">{token.symbol}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">Stake Amount</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          {...field}
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          className="h-16 text-2xl font-semibold pr-20"
                          data-testid="input-stake-amount"
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="absolute right-2 top-1/2 -translate-y-1/2"
                          onClick={handleMaxClick}
                          data-testid="button-max-stake"
                        >
                          MAX
                        </Button>
                      </div>
                    </FormControl>
                    {selectedToken && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Balance: 100.00 {selectedToken.symbol}
                      </p>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="p-4 bg-muted/50 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Your Starting Mass</span>
                  <div className="flex items-center gap-2">
                    <div 
                      className="rounded-full bg-gradient-to-br from-chart-1 to-chart-3"
                      style={{ 
                        width: Math.min(40, Math.max(16, estimatedMass / 5)),
                        height: Math.min(40, Math.max(16, estimatedMass / 5)),
                      }}
                    />
                    <span className="text-xl font-bold">{estimatedMass}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Starting Energy</span>
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-chart-4" />
                    <span className="font-semibold">100%</span>
                  </div>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full h-14 text-lg font-semibold rounded-xl"
                disabled={isLoading}
                data-testid="button-stake-play"
              >
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                    Confirming...
                  </div>
                ) : (
                  "Stake & Play"
                )}
              </Button>
            </form>
          </Form>

          <p className="text-xs text-center text-muted-foreground">
            Powered by <span className="font-semibold text-foreground">Base Network</span>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
