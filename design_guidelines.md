# CoinEater Mini-App Design Guidelines

## Design Approach
**Reference-Based: Competitive Web3 Gaming**  
Drawing inspiration from Hole.io's minimalist arcade aesthetic, Agar.io's competitive clarity, and modern Web3 platforms like Base Network's clean interface. The design balances playful gaming energy with professional Web3 credibility.

## Typography System

**Primary Font**: Inter or DM Sans (Google Fonts)  
**Accent Font**: Poppins or Orbitron for game branding and stats

**Hierarchy**:
- Game Title/Branding: 48px, Bold (800)
- HUD Stats/Scores: 24px, Semibold (600)
- Button Labels: 16px, Medium (500)
- Body/Instructions: 14px, Regular (400)
- Small Stats/Tooltips: 12px, Medium (500)

## Layout & Spacing System

**Tailwind Units**: Use 2, 4, 6, 8, 12, 16 for consistent rhythm (p-2, m-4, gap-6, etc.)

**Core Layouts**:

1. **Pre-Game Staking Screen** (Full viewport)
   - Centered modal card: max-w-md with p-8
   - Logo/branding at top with mb-8
   - Form stack with gap-6
   - Bottom actions with mt-8

2. **Game Canvas** (100vh, 100vw)
   - Full-screen game render
   - Fixed position HUD overlays
   - No scroll, immersive experience

3. **HUD Overlay System**:
   - Top bar: Fixed top, full-width, px-6 py-4
   - Player stats: Fixed top-right, p-4, gap-3
   - Leaderboard: Fixed right, top-24, p-4
   - Energy/Mass indicator: Fixed bottom-left, p-6

## Component Library

### Navigation/Game UI

**Top HUD Bar**:
- Horizontal flex layout with justify-between
- Left: Game timer, round number
- Center: Current players alive count
- Right: Wallet address (truncated), exit button
- Use backdrop-blur-md for translucent overlay
- Height: h-16

**Staking Interface Card**:
- Rounded-2xl with backdrop-blur-lg
- Shadow-2xl elevation
- Grid layout for form fields (grid gap-4)
- Token selector: Full-width dropdown with icon support
- Amount input: Large text input with max button
- Stake button: Full-width, h-14, rounded-xl
- Connected wallet indicator at top with green dot
- "Your Starting Mass: X" preview below input

**Leaderboard Panel**:
- Width: w-64
- Rounded-xl card with backdrop-blur
- Player list: Stack with gap-2
- Each player row: Flex with justify-between, p-3
- Rank badge, player name (truncated), mass value
- Current player highlighted treatment

### Game Elements Visual Structure

**Player Circle Representation**:
- Canvas-rendered circle
- Size proportional to staked value/consumed mass
- Smooth scaling animations (avoid janky jumps)
- Player name label floating above

**Consumable Objects**:
- Dust: Small circles (10-20px radius)
- Trash Cans: Medium sprites (30-40px)
- Trees: Larger sprites (50-80px)
- Scattered randomly across canvas
- Slight idle animation (pulse at 0.5s intervals)

**Elimination Animation**:
- Absorbed player shrinks rapidly (0.3s)
- Brief particle burst effect
- Mass transfer visual feedback

### Forms & Inputs

**Token Selector Dropdown**:
- Height: h-12
- Rounded-lg borders
- Flex layout with token icon (h-6 w-6) + name + balance
- Chevron icon on right
- Focus ring treatment

**Stake Amount Input**:
- Height: h-16 for prominence
- Large number display (text-2xl)
- "Max" button positioned absolute right with px-4
- Helper text below showing USD equivalent
- Validation states (insufficient balance warning)

**Action Buttons**:
- Primary (Stake/Play): h-14, rounded-xl, font-semibold, full-width
- Secondary (Cancel/Exit): h-12, rounded-lg, border variant
- Hover states: Subtle scale(1.02) transform

### Data Displays

**Player Stats Panel** (Top Right):
- Stack layout with gap-2
- Current Mass: Large number (text-3xl) + unit
- Energy Bar: Horizontal progress bar, h-2, rounded-full
- Rank: "#X of Y players"
- Consumed objects counter

**Round Info** (Top Left):
- Timer: MM:SS format, text-2xl, monospace font
- Round number badge
- Total pot value

**Winner Modal** (Post-Game):
- Centered overlay: max-w-lg
- Trophy/celebration icon at top (h-24 w-24)
- Winner stats: Grid with 2 columns
- Prize amount: Extra large (text-5xl)
- "Claim Prize" button: h-16, rounded-xl
- "Play Again" secondary option

### Overlays & Modals

**Loading States**:
- Centered spinner with game logo
- "Connecting to Base..." / "Confirming transaction..." text
- Backdrop overlay with backdrop-blur-sm

**Connection Modal**:
- Centered card: max-w-sm, p-8
- Base logo prominent (h-16)
- Wallet connect button stack
- "Powered by Base Network" footer text

## Visual Effects & Motion

**Strategic Animation Points**:
1. Staking confirmation: Success checkmark animation (0.5s)
2. Player growth: Smooth scale transform when consuming
3. Elimination: Quick shrink + particle effect
4. HUD updates: Gentle number count-up animations
5. Modal entrances: Slide-up with fade (0.3s ease-out)

**Performance Constraints**:
- Canvas rendering at 60fps minimum
- Avoid excessive DOM animations
- Use CSS transforms over position changes
- requestAnimationFrame for game loop

## Iconography

**Library**: Heroicons (CDN)
- Wallet: wallet icon
- Stats: chart-bar icon
- Settings: cog-6-tooth icon
- Exit: x-mark icon
- Trophy: trophy icon
- Energy: bolt icon

## Images

**Hero/Branding**:
- Game logo: Stylized coin with bite mark, placed in pre-game modal header
- Background: Subtle geometric pattern or gradient mesh (optional canvas background texture)

**In-Game Graphics**:
- Consumable sprites: Simple illustrated icons for trash cans, trees (pixel art or vector style)
- All game objects rendered on canvas, not as DOM images

## Accessibility & Polish

- Keyboard controls clearly documented in help overlay
- High contrast mode for HUD text over gameplay
- Touch-friendly button targets (min 44px height)
- Clear focus indicators for keyboard navigation
- Transaction confirmation states prominently displayed
- Error messages with actionable guidance
- Responsive breakpoints: Full game at md:, simplified mobile UI at base

## Critical Layout Notes

- Pre-game interface uses standard centered modal pattern
- Game canvas takes 100% viewport during active play
- All HUD elements use fixed positioning with backdrop-blur for legibility
- Never obstruct central gameplay area with UI
- Maintain 16px minimum padding from screen edges for HUD elements
- Post-game modal overlays entire canvas with prominent results