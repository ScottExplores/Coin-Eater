import { createPublicClient, createWalletClient, custom, http, formatEther, parseEther } from 'viem';
import { base, baseSepolia } from 'viem/chains';

// Base Network Configuration
export const CHAIN = baseSepolia; // Use testnet for development

// Treasury Address (10% of winnings go here)
export const TREASURY_ADDRESS = '0x742d35Cc6634C0532925a3b844Bc9e7595f1aFe3' as const;

// Mock Contract Address
export const GAME_CONTRACT_ADDRESS = '0x1234567890123456789012345678901234567890' as const;

// Wallet Connection State
export interface WalletState {
  isConnected: boolean;
  address: string | null;
  chainId: number | null;
  balance: string;
}

// Create public client for reading
export function createBasePublicClient() {
  return createPublicClient({
    chain: CHAIN,
    transport: http(),
  });
}

// Check if we're in a browser with ethereum provider
export function hasEthereumProvider(): boolean {
  return typeof window !== 'undefined' && 'ethereum' in window;
}

// Connect to wallet (Base App native or injected provider)
export async function connectWallet(): Promise<WalletState> {
  if (!hasEthereumProvider()) {
    // Mock wallet for development
    return {
      isConnected: true,
      address: '0x' + Array(40).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join(''),
      chainId: CHAIN.id,
      balance: '1.5',
    };
  }

  try {
    const ethereum = (window as any).ethereum;
    
    // Request accounts
    const accounts = await ethereum.request({ method: 'eth_requestAccounts' });
    
    // Get chain ID
    const chainId = await ethereum.request({ method: 'eth_chainId' });
    
    // Get balance
    const balance = await ethereum.request({
      method: 'eth_getBalance',
      params: [accounts[0], 'latest'],
    });

    return {
      isConnected: true,
      address: accounts[0],
      chainId: parseInt(chainId, 16),
      balance: formatEther(BigInt(balance)),
    };
  } catch (error) {
    console.error('Failed to connect wallet:', error);
    throw error;
  }
}

// Disconnect wallet
export function disconnectWallet(): WalletState {
  return {
    isConnected: false,
    address: null,
    chainId: null,
    balance: '0',
  };
}

// Switch to Base Network
export async function switchToBase(): Promise<void> {
  if (!hasEthereumProvider()) return;

  const ethereum = (window as any).ethereum;
  
  try {
    await ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: `0x${CHAIN.id.toString(16)}` }],
    });
  } catch (error: any) {
    // Chain not added, add it
    if (error.code === 4902) {
      await ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [{
          chainId: `0x${CHAIN.id.toString(16)}`,
          chainName: CHAIN.name,
          nativeCurrency: CHAIN.nativeCurrency,
          rpcUrls: [CHAIN.rpcUrls.default.http[0]],
          blockExplorerUrls: [CHAIN.blockExplorers?.default.url],
        }],
      });
    }
  }
}

// Format address for display (0x1234...5678)
export function truncateAddress(address: string): string {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

// Calculate initial mass from staked amount (1 token = 10 mass units)
export function calculateMass(amount: string): number {
  const parsed = parseFloat(amount);
  if (isNaN(parsed)) return 50; // Minimum mass
  return Math.max(50, Math.floor(parsed * 10));
}

// Calculate payout amounts
export function calculatePayouts(totalPot: string): { winner: string; treasury: string } {
  const pot = parseFloat(totalPot);
  return {
    winner: (pot * 0.9).toFixed(4),
    treasury: (pot * 0.1).toFixed(4),
  };
}
