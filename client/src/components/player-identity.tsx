import { Avatar, Name, Badge } from "@coinbase/onchainkit/identity";
import { base, baseSepolia } from "viem/chains";
import { truncateAddress } from "@/lib/web3";

interface PlayerIdentityProps {
  address: `0x${string}`;
  size?: "sm" | "md" | "lg";
  showName?: boolean;
  showBadge?: boolean;
  className?: string;
}

const sizeClasses = {
  sm: "w-6 h-6",
  md: "w-8 h-8",
  lg: "w-12 h-12",
};

export function PlayerIdentity({ 
  address, 
  size = "md", 
  showName = true,
  showBadge = false,
  className = "" 
}: PlayerIdentityProps) {
  const chain = baseSepolia;
  
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className={`${sizeClasses[size]} rounded-full overflow-hidden flex-shrink-0`}>
        <Avatar 
          address={address} 
          chain={chain}
          className="w-full h-full"
        />
      </div>
      {showName && (
        <div className="min-w-0 truncate">
          <Name 
            address={address} 
            chain={chain}
            className="text-sm font-medium"
          >
            {showBadge && <Badge />}
          </Name>
        </div>
      )}
    </div>
  );
}

interface PlayerAvatarProps {
  address: `0x${string}`;
  size?: number;
  className?: string;
  fallbackColor?: string;
}

export function PlayerAvatar({ 
  address, 
  size = 32,
  className = "",
  fallbackColor = "#3b82f6"
}: PlayerAvatarProps) {
  const chain = baseSepolia;
  
  return (
    <div 
      className={`rounded-full overflow-hidden flex-shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <Avatar 
        address={address} 
        chain={chain}
        defaultComponent={
          <div 
            className="w-full h-full flex items-center justify-center text-white font-bold"
            style={{ backgroundColor: fallbackColor }}
          >
            {address.slice(2, 4).toUpperCase()}
          </div>
        }
      />
    </div>
  );
}

export function PlayerName({ 
  address, 
  className = "" 
}: { 
  address: `0x${string}`; 
  className?: string;
}) {
  const chain = baseSepolia;
  
  return (
    <Name 
      address={address} 
      chain={chain}
      className={className}
    />
  );
}
