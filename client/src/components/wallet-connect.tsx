import { useAccount, useBalance, useConnect, useDisconnect } from "wagmi";
import { coinbaseWallet } from "wagmi/connectors";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Coins, Wallet as WalletIcon, LogOut, Copy, Check } from "lucide-react";
import { useState } from "react";
import { truncateAddress } from "@/lib/web3";

interface WalletConnectProps {
  onConnected?: () => void;
  onEnableDemoMode?: () => void;
}

export function WalletConnect({ onConnected, onEnableDemoMode }: WalletConnectProps) {
  const { address, isConnected, isConnecting } = useAccount();
  const { data: balanceData } = useBalance({ address });
  const { connect, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const [copied, setCopied] = useState(false);

  const handleConnect = () => {
    connect({
      connector: coinbaseWallet({
        appName: 'CoinEater',
        preference: 'smartWalletOnly',
      }),
    });
  };

  const handleCopy = () => {
    if (address) {
      navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (isConnected && address) {
    onConnected?.();
    return null;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
            <Coins className="w-8 h-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold">CoinEater</CardTitle>
          <p className="text-muted-foreground mt-2">
            Stake your tokens, eat your opponents, win the pot!
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            onClick={handleConnect}
            disabled={isPending || isConnecting}
            className="w-full"
            size="lg"
            data-testid="button-connect-wallet"
          >
            <WalletIcon className="w-5 h-5 mr-2" />
            {isPending || isConnecting ? "Connecting..." : "Connect Smart Wallet"}
          </Button>
          
          {onEnableDemoMode && (
            <Button
              onClick={onEnableDemoMode}
              variant="outline"
              className="w-full"
              size="lg"
              data-testid="button-demo-mode"
            >
              Try Demo Mode
            </Button>
          )}
          
          <div className="text-center text-sm text-muted-foreground">
            <p>Connect your Base wallet to start playing</p>
            <p className="mt-1">Supports Coinbase Smart Wallet</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function WalletIdentityBadge() {
  const { address, isConnected } = useAccount();
  const { data: balanceData } = useBalance({ address });
  const { disconnect } = useDisconnect();
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (address) {
      navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!isConnected || !address) {
    return null;
  }

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-md">
        <span className="text-sm font-medium" data-testid="text-wallet-address">
          {truncateAddress(address)}
        </span>
        <Button
          size="icon"
          variant="ghost"
          className="h-6 w-6"
          onClick={handleCopy}
          data-testid="button-copy-address"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
        </Button>
      </div>
      {balanceData && (
        <span className="text-sm text-muted-foreground" data-testid="text-wallet-balance">
          {parseFloat(balanceData.formatted).toFixed(4)} {balanceData.symbol}
        </span>
      )}
      <Button
        size="icon"
        variant="ghost"
        onClick={() => disconnect()}
        data-testid="button-disconnect"
      >
        <LogOut className="h-4 w-4" />
      </Button>
    </div>
  );
}
