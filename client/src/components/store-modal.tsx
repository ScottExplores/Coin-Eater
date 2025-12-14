import { X, Coins, Gem, Zap, Palette, Rocket, Check, Lock, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { type StoreItem, type PlayerInventory } from "@shared/schema";

interface StoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventory: PlayerInventory;
  storeItems: StoreItem[];
  onPurchase: (itemId: string) => void;
  onEquip: (itemId: string) => void;
}

const ICON_MAP: Record<string, typeof Zap> = {
  zap: Zap,
  palette: Palette,
  rocket: Rocket,
};

export function StoreModal({ isOpen, onClose, inventory, storeItems, onPurchase, onEquip }: StoreModalProps) {
  if (!isOpen) return null;

  const upgrades = storeItems.filter(item => item.category === 'upgrade');
  const skins = storeItems.filter(item => item.category === 'skin');
  const powerups = storeItems.filter(item => item.category === 'powerup');

  const renderItem = (item: StoreItem) => {
    const IconComponent = ICON_MAP[item.icon] || Zap;
    const isOwned = inventory.ownedItems.includes(item.id);
    const isEquipped = inventory.equippedSkin === item.id || inventory.equippedUpgrades.includes(item.id);
    const canAfford = item.currency === 'coins' ? inventory.coins >= item.price : inventory.gems >= item.price;

    return (
      <Card 
        key={item.id} 
        className={`transition-all ${isEquipped ? 'border-[#0052FF] border-2' : ''}`}
        data-testid={`store-item-${item.id}`}
      >
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div 
              className="w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ 
                background: item.skinData?.color 
                  ? `linear-gradient(135deg, ${item.skinData.color}, ${item.skinData.gradient?.[0] || item.skinData.color})`
                  : 'linear-gradient(135deg, #0052FF, #0BC5EA)'
              }}
            >
              <IconComponent className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-sm truncate">{item.name}</h4>
              <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
            </div>
          </div>
          
          {item.effect && (
            <Badge variant="secondary" className="text-xs">
              +{item.effect.value}% {item.effect.type.replace('_', ' ')}
            </Badge>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {item.currency === 'coins' ? (
                <Coins className="w-4 h-4 text-[#F6C851]" />
              ) : (
                <Gem className="w-4 h-4 text-[#8b5cf6]" />
              )}
              <span className="font-semibold text-sm">{item.price.toLocaleString()}</span>
            </div>

            {!item.unlocked ? (
              <Button size="sm" variant="secondary" disabled>
                <Lock className="w-3 h-3 mr-1" />
                Locked
              </Button>
            ) : isOwned ? (
              isEquipped ? (
                <Button size="sm" variant="secondary" disabled>
                  <Check className="w-3 h-3 mr-1" />
                  Equipped
                </Button>
              ) : (
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => onEquip(item.id)}
                  data-testid={`button-equip-${item.id}`}
                >
                  Equip
                </Button>
              )
            ) : (
              <Button 
                size="sm" 
                disabled={!canAfford}
                onClick={() => onPurchase(item.id)}
                data-testid={`button-buy-${item.id}`}
              >
                <ShoppingCart className="w-3 h-3 mr-1" />
                Buy
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm z-50">
      <Card className="w-full max-w-2xl mx-4 max-h-[90vh] flex flex-col">
        <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#0052FF] to-[#0BC5EA] flex items-center justify-center">
              <ShoppingCart className="w-5 h-5 text-white" />
            </div>
            <CardTitle>Store</CardTitle>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <Coins className="w-5 h-5 text-[#F6C851]" />
              <span className="font-semibold">{inventory.coins.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1">
              <Gem className="w-5 h-5 text-[#8b5cf6]" />
              <span className="font-semibold">{inventory.gems.toLocaleString()}</span>
            </div>
            <Button 
              size="icon" 
              variant="ghost" 
              onClick={onClose}
              data-testid="button-close-store"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex-1 overflow-hidden p-0">
          <Tabs defaultValue="upgrades" className="h-full flex flex-col">
            <TabsList className="mx-4 mb-4 grid grid-cols-3">
              <TabsTrigger value="upgrades" data-testid="tab-upgrades">
                <Zap className="w-4 h-4 mr-1" />
                Upgrades
              </TabsTrigger>
              <TabsTrigger value="skins" data-testid="tab-skins">
                <Palette className="w-4 h-4 mr-1" />
                Skins
              </TabsTrigger>
              <TabsTrigger value="powerups" data-testid="tab-powerups">
                <Rocket className="w-4 h-4 mr-1" />
                Power-ups
              </TabsTrigger>
            </TabsList>

            <ScrollArea className="flex-1 px-4 pb-4">
              <TabsContent value="upgrades" className="m-0">
                <div className="grid sm:grid-cols-2 gap-3">
                  {upgrades.map(renderItem)}
                </div>
              </TabsContent>
              <TabsContent value="skins" className="m-0">
                <div className="grid sm:grid-cols-2 gap-3">
                  {skins.map(renderItem)}
                </div>
              </TabsContent>
              <TabsContent value="powerups" className="m-0">
                <div className="grid sm:grid-cols-2 gap-3">
                  {powerups.map(renderItem)}
                </div>
              </TabsContent>
            </ScrollArea>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
