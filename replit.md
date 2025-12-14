# CoinEater Mini-App

## Overview

CoinEater is a competitive Web3 mini-game built on Base Network. Players stake ERC-20 creator coins to enter game rounds, grow by consuming objects and eliminating opponents in an Agar.io-style gameplay experience. The last player standing claims 90% of the pooled stakes, with 10% going to the treasury.

The application uses a full-stack TypeScript architecture with React frontend, Express backend, and PostgreSQL database with Drizzle ORM.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack React Query for server state
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming (light/dark mode support)
- **Game Engine**: Phaser 3 for the main game canvas rendering
- **Build Tool**: Vite with path aliases (@/, @shared/, @assets/)

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **HTTP Server**: Node.js http module (supports WebSocket upgrade path)
- **API Pattern**: RESTful endpoints under /api prefix
- **Runtime**: tsx for development, esbuild for production bundling

### Data Storage
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema Location**: shared/schema.ts (shared between frontend and backend)
- **Migrations**: drizzle-kit for schema management
- **Current Storage**: MemStorage class (in-memory) with interface ready for database implementation
- **Tables**: tokens, gameRounds, stakes

### Game State Models
- **GameRound**: Tracks round status (waiting/active/completed), total pot, winner
- **Stake**: Player entry with wallet address, token, amount, elimination status
- **PlayerState**: Runtime game state with position, mass, velocity, color
- **ConsumableObject**: In-game objects (dust, trash, tree) with positions and values

### Web3 Integration
- **Network**: Base Sepolia (testnet) / Base mainnet
- **Library**: viem for Ethereum interactions
- **Wallet**: Supports injected providers (MetaMask, etc.) with mock fallback for development
- **Token Standard**: ERC-20 creator coins
- **Payout Split**: 90% winner / 10% treasury

### Design System
- **Typography**: Inter/DM Sans for body, Poppins/Orbitron for game branding
- **Color Scheme**: HSL-based with CSS variables, chart colors for game elements
- **Component Patterns**: Cards for modals, fixed-position HUD overlays for game UI
- **Responsive**: Mobile detection hook, different layouts for desktop/mobile

## External Dependencies

### Database
- PostgreSQL (configured via DATABASE_URL environment variable)
- connect-pg-simple for session storage

### UI Libraries
- Full Radix UI primitive suite (dialog, dropdown, tabs, toast, etc.)
- Lucide React for icons
- class-variance-authority for component variants
- embla-carousel-react for carousels
- react-day-picker for calendar
- vaul for drawer component
- cmdk for command palette

### Game Engine
- Phaser 3 for 2D game rendering and physics

### Form Handling
- react-hook-form with @hookform/resolvers
- zod for schema validation
- drizzle-zod for database schema to Zod conversion

### Development Tools
- Vite with HMR
- Replit-specific plugins (cartographer, dev-banner, runtime-error-modal)
- TypeScript with strict mode