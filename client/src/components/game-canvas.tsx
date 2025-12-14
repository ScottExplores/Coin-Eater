import { useEffect, useRef, useCallback } from "react";
import Phaser from "phaser";
import { type PlayerState, type ConsumableObject } from "@shared/schema";

interface GameCanvasProps {
  player: PlayerState;
  players: PlayerState[];
  consumables: ConsumableObject[];
  onPlayerMove: (x: number, y: number) => void;
  onConsumeObject: (objectId: string, value: number) => void;
  onEliminatePlayer: (playerId: string) => void;
}

const WORLD_WIDTH = 3000;
const WORLD_HEIGHT = 3000;

const BASE_COLORS = {
  primary: 0x0052FF,
  secondary: 0x0BC5EA,
  accent: 0xF6C851,
  background: 0x0B1220,
  grid: 0x1B2333,
  gridLine: 0x2A3655,
};

const PLAYER_COLORS: Record<string, number> = {
  '#0052FF': 0x0052FF,
  '#0BC5EA': 0x0BC5EA,
  '#3b82f6': 0x3b82f6,
  '#ef4444': 0xef4444,
  '#22c55e': 0x22c55e,
  '#f59e0b': 0xf59e0b,
  '#8b5cf6': 0x8b5cf6,
  '#ec4899': 0xec4899,
  '#06b6d4': 0x06b6d4,
  '#f97316': 0xf97316,
};

const CONSUMABLE_TIERS = {
  small: { minMass: 0, colors: [0x3381FF, 0x0BC5EA, 0x64B5F6] },
  medium: { minMass: 20, colors: [0x0052FF, 0xF6C851, 0x22c55e] },
  large: { minMass: 60, colors: [0x8b5cf6, 0xec4899, 0xF6C851] },
  epic: { minMass: 120, colors: [0x0052FF, 0xFFD700] },
};

class MainScene extends Phaser.Scene {
  private playerCircle!: Phaser.GameObjects.Container;
  private otherPlayers: Map<string, Phaser.GameObjects.Container> = new Map();
  private consumableObjects: Map<string, Phaser.GameObjects.Container> = new Map();
  private playerData!: PlayerState;
  private allPlayers: PlayerState[] = [];
  private allConsumables: ConsumableObject[] = [];
  private onPlayerMove!: (x: number, y: number) => void;
  private onConsumeObject!: (objectId: string, value: number) => void;
  private onEliminatePlayer!: (playerId: string) => void;
  private targetX: number = WORLD_WIDTH / 2;
  private targetY: number = WORLD_HEIGHT / 2;
  private currentZoom: number = 1.8;
  private targetZoom: number = 1.8;
  private backgroundStars: Phaser.GameObjects.Graphics | null = null;

  constructor() {
    super({ key: 'MainScene' });
  }

  init(data: {
    player?: PlayerState;
    players?: PlayerState[];
    consumables?: ConsumableObject[];
    onPlayerMove?: (x: number, y: number) => void;
    onConsumeObject?: (objectId: string, value: number) => void;
    onEliminatePlayer?: (playerId: string) => void;
  }) {
    if (data.player) {
      this.playerData = data.player;
      this.targetX = data.player.x;
      this.targetY = data.player.y;
    }
    if (data.players) {
      this.allPlayers = data.players;
    }
    if (data.consumables) {
      this.allConsumables = data.consumables;
    }
    if (data.onPlayerMove) {
      this.onPlayerMove = data.onPlayerMove;
    }
    if (data.onConsumeObject) {
      this.onConsumeObject = data.onConsumeObject;
    }
    if (data.onEliminatePlayer) {
      this.onEliminatePlayer = data.onEliminatePlayer;
    }
  }

  create() {
    this.cameras.main.setBackgroundColor(BASE_COLORS.background);
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    
    this.drawBackground();
    this.drawGrid();
    this.createConsumables();
    this.createOtherPlayers();
    this.createPlayerCircle();
    
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    if (this.playerCircle) {
      this.cameras.main.startFollow(this.playerCircle, true, 0.08, 0.08);
    }
    this.currentZoom = 1.8;
    this.targetZoom = 1.8;
    this.cameras.main.setZoom(this.currentZoom);

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.targetX = Phaser.Math.Clamp(worldPoint.x, 0, WORLD_WIDTH);
      this.targetY = Phaser.Math.Clamp(worldPoint.y, 0, WORLD_HEIGHT);
    });

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (!this.playerData) return;
      const speed = 50;
      switch (event.key.toLowerCase()) {
        case 'w':
        case 'arrowup':
          this.targetY = Math.max(0, this.playerData.y - speed);
          break;
        case 's':
        case 'arrowdown':
          this.targetY = Math.min(WORLD_HEIGHT, this.playerData.y + speed);
          break;
        case 'a':
        case 'arrowleft':
          this.targetX = Math.max(0, this.playerData.x - speed);
          break;
        case 'd':
        case 'arrowright':
          this.targetX = Math.min(WORLD_WIDTH, this.playerData.x + speed);
          break;
      }
    });
  }

  private drawBackground() {
    this.backgroundStars = this.add.graphics();
    for (let i = 0; i < 200; i++) {
      const x = Math.random() * WORLD_WIDTH;
      const y = Math.random() * WORLD_HEIGHT;
      const size = Math.random() * 2 + 1;
      const alpha = Math.random() * 0.5 + 0.2;
      this.backgroundStars.fillStyle(0xFFFFFF, alpha);
      this.backgroundStars.fillCircle(x, y, size);
    }
    for (let i = 0; i < 30; i++) {
      const x = Math.random() * WORLD_WIDTH;
      const y = Math.random() * WORLD_HEIGHT;
      const size = Math.random() * 4 + 2;
      this.backgroundStars.fillStyle(BASE_COLORS.primary, 0.15);
      this.backgroundStars.fillCircle(x, y, size);
    }
  }

  private drawGrid() {
    const graphics = this.add.graphics();
    graphics.lineStyle(1, BASE_COLORS.gridLine, 0.25);
    
    const gridSize = 60;
    for (let x = 0; x <= WORLD_WIDTH; x += gridSize) {
      graphics.lineBetween(x, 0, x, WORLD_HEIGHT);
    }
    for (let y = 0; y <= WORLD_HEIGHT; y += gridSize) {
      graphics.lineBetween(0, y, WORLD_WIDTH, y);
    }

    const borderGraphics = this.add.graphics();
    borderGraphics.lineStyle(6, BASE_COLORS.primary, 0.8);
    borderGraphics.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    
    const glowGraphics = this.add.graphics();
    glowGraphics.lineStyle(12, BASE_COLORS.primary, 0.2);
    glowGraphics.strokeRect(-3, -3, WORLD_WIDTH + 6, WORLD_HEIGHT + 6);
  }
  
  private calculateZoom(): number {
    if (!this.playerData) return 1.8;
    const mass = this.playerData.mass;
    const minZoom = 0.6;
    const maxZoom = 1.8;
    const zoomFactor = Math.max(minZoom, maxZoom - (mass / 800));
    return Phaser.Math.Clamp(zoomFactor, minZoom, maxZoom);
  }

  private updateCameraZoom() {
    this.targetZoom = this.calculateZoom();
    this.currentZoom = Phaser.Math.Linear(this.currentZoom, this.targetZoom, 0.02);
    this.cameras.main.setZoom(this.currentZoom);
  }

  private createPlayerCircle() {
    if (!this.playerData) return;
    const radius = this.massToRadius(this.playerData.mass);
    const color = PLAYER_COLORS[this.playerData.color] || 0x3b82f6;
    
    const container = this.add.container(this.playerData.x, this.playerData.y);
    
    const glow = this.add.circle(0, 0, radius + 10, color, 0.2);
    container.add(glow);
    
    const circle = this.add.circle(0, 0, radius, color);
    circle.setStrokeStyle(3, 0xffffff, 0.5);
    container.add(circle);
    
    const text = this.add.text(0, 0, this.playerData.mass.toString(), {
      fontSize: `${Math.max(14, radius / 2)}px`,
      fontFamily: 'Poppins, sans-serif',
      color: '#ffffff',
      fontStyle: 'bold',
    });
    text.setOrigin(0.5, 0.5);
    container.add(text);
    
    const nameText = this.add.text(0, -radius - 15, this.playerData.name || 'You', {
      fontSize: '14px',
      fontFamily: 'Inter, sans-serif',
      color: '#ffffff',
      backgroundColor: '#00000080',
      padding: { x: 6, y: 2 },
    });
    nameText.setOrigin(0.5, 1);
    container.add(nameText);
    
    container.setData('circle', circle);
    container.setData('glow', glow);
    container.setData('massText', text);
    container.setData('nameText', nameText);
    
    this.playerCircle = container;
  }

  private createOtherPlayers() {
    if (!this.playerData) return;
    this.allPlayers.forEach(player => {
      if (player.id === this.playerData.id || player.isEliminated) return;
      this.addOtherPlayer(player);
    });
  }

  private addOtherPlayer(player: PlayerState) {
    const radius = this.massToRadius(player.mass);
    const color = PLAYER_COLORS[player.color] || 0xef4444;
    
    const container = this.add.container(player.x, player.y);
    
    const circle = this.add.circle(0, 0, radius, color);
    circle.setStrokeStyle(2, 0xffffff, 0.3);
    container.add(circle);
    
    const text = this.add.text(0, 0, player.mass.toString(), {
      fontSize: `${Math.max(12, radius / 2)}px`,
      fontFamily: 'Poppins, sans-serif',
      color: '#ffffff',
    });
    text.setOrigin(0.5, 0.5);
    container.add(text);
    
    const nameText = this.add.text(0, -radius - 10, player.name, {
      fontSize: '12px',
      fontFamily: 'Inter, sans-serif',
      color: '#ffffff',
      backgroundColor: '#00000080',
      padding: { x: 4, y: 1 },
    });
    nameText.setOrigin(0.5, 1);
    container.add(nameText);
    
    container.setData('circle', circle);
    container.setData('massText', text);
    container.setData('nameText', nameText);
    container.setData('playerId', player.id);
    
    this.otherPlayers.set(player.id, container);
  }

  private createConsumables() {
    this.allConsumables.forEach(obj => {
      if (obj.consumed) return;
      this.addConsumable(obj);
    });
  }

  private addConsumable(obj: ConsumableObject) {
    const container = this.add.container(obj.x, obj.y);
    
    const tier = this.getConsumableTier(obj.value);
    const tierConfig = CONSUMABLE_TIERS[tier];
    const color = tierConfig.colors[Math.floor(Math.random() * tierConfig.colors.length)];
    
    let radius: number;
    let hasGlow = false;
    let strokeWidth = 0;
    let strokeColor = 0xFFFFFF;
    
    switch (tier) {
      case 'small':
        radius = 6 + Math.random() * 6;
        break;
      case 'medium':
        radius = 14 + Math.random() * 8;
        hasGlow = true;
        strokeWidth = 2;
        strokeColor = 0xFFFFFF;
        break;
      case 'large':
        radius = 25 + Math.random() * 15;
        hasGlow = true;
        strokeWidth = 3;
        strokeColor = BASE_COLORS.accent;
        break;
      case 'epic':
        radius = 45 + Math.random() * 20;
        hasGlow = true;
        strokeWidth = 4;
        strokeColor = 0xFFD700;
        break;
      default:
        radius = 8;
    }
    
    if (hasGlow) {
      const glow = this.add.circle(0, 0, radius + 8, color, 0.2);
      container.add(glow);
      
      this.tweens.add({
        targets: glow,
        alpha: { from: 0.15, to: 0.35 },
        duration: 800 + Math.random() * 400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
    
    const circle = this.add.circle(0, 0, radius, color);
    if (strokeWidth > 0) {
      circle.setStrokeStyle(strokeWidth, strokeColor, 0.6);
    }
    container.add(circle);
    
    if (tier === 'epic') {
      const innerGlow = this.add.circle(0, 0, radius * 0.6, 0xFFFFFF, 0.3);
      container.add(innerGlow);
    }
    
    container.setData('objectId', obj.id);
    container.setData('value', obj.value);
    container.setData('type', obj.type);
    container.setData('tier', tier);
    container.setData('radius', radius);
    
    const pulseScale = tier === 'epic' ? 1.15 : tier === 'large' ? 1.12 : 1.08;
    const pulseDuration = tier === 'epic' ? 400 : tier === 'large' ? 500 : 600;
    
    this.tweens.add({
      targets: container,
      scaleX: pulseScale,
      scaleY: pulseScale,
      duration: pulseDuration,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    
    this.consumableObjects.set(obj.id, container);
  }
  
  private getConsumableTier(value: number): 'small' | 'medium' | 'large' | 'epic' {
    if (value >= 35) return 'epic';
    if (value >= 20) return 'large';
    if (value >= 10) return 'medium';
    return 'small';
  }

  private massToRadius(mass: number): number {
    return Math.max(20, Math.sqrt(mass) * 3);
  }

  update() {
    if (!this.playerCircle || !this.playerData || this.playerData.isEliminated) return;

    this.updateCameraZoom();

    const speed = Math.max(2, 8 - (this.playerData.mass / 100));
    const dx = this.targetX - this.playerData.x;
    const dy = this.targetY - this.playerData.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance > 5) {
      const moveX = (dx / distance) * speed;
      const moveY = (dy / distance) * speed;
      
      this.playerData.x += moveX;
      this.playerData.y += moveY;
      
      this.playerData.x = Phaser.Math.Clamp(this.playerData.x, 0, WORLD_WIDTH);
      this.playerData.y = Phaser.Math.Clamp(this.playerData.y, 0, WORLD_HEIGHT);
      
      this.playerCircle.setPosition(this.playerData.x, this.playerData.y);
      this.onPlayerMove(this.playerData.x, this.playerData.y);
    }

    this.checkConsumableCollisions();
    this.checkPlayerCollisions();
  }

  private checkConsumableCollisions() {
    if (!this.playerData) return;
    const playerRadius = this.massToRadius(this.playerData.mass);
    
    this.consumableObjects.forEach((container, objectId) => {
      const dx = container.x - this.playerData.x;
      const dy = container.y - this.playerData.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      const objRadius = (container.getData('radius') as number) || 10;
      const tier = container.getData('tier') as keyof typeof CONSUMABLE_TIERS;
      
      const minMassRequired = CONSUMABLE_TIERS[tier]?.minMass || 0;
      if (this.playerData.mass < minMassRequired) return;
      
      if (distance < playerRadius - objRadius / 2) {
        const value = container.getData('value') as number;
        
        this.tweens.add({
          targets: container,
          scale: 0,
          alpha: 0,
          duration: 150,
          ease: 'Power2',
          onComplete: () => {
            container.destroy();
            this.consumableObjects.delete(objectId);
          }
        });
        
        this.onConsumeObject(objectId, value);
      }
    });
  }

  private checkPlayerCollisions() {
    if (!this.playerData) return;
    const playerRadius = this.massToRadius(this.playerData.mass);
    
    this.otherPlayers.forEach((container, playerId) => {
      const dx = container.x - this.playerData.x;
      const dy = container.y - this.playerData.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      const otherPlayer = this.allPlayers.find(p => p.id === playerId);
      if (!otherPlayer || otherPlayer.isEliminated) return;
      
      const otherRadius = this.massToRadius(otherPlayer.mass);
      const overlapThreshold = (playerRadius + otherRadius) * 0.6;
      
      if (distance < overlapThreshold) {
        if (this.playerData.mass > otherPlayer.mass * 1.1) {
          this.tweens.add({
            targets: container,
            scale: 0,
            alpha: 0,
            duration: 300,
            ease: 'Power2',
            onComplete: () => {
              container.destroy();
              this.otherPlayers.delete(playerId);
            }
          });
          
          this.createEliminationParticles(container.x, container.y, otherPlayer.color);
          this.onEliminatePlayer(playerId);
        }
      }
    });
  }

  private createEliminationParticles(x: number, y: number, color: string) {
    const colorNum = PLAYER_COLORS[color] || 0xef4444;
    
    for (let i = 0; i < 8; i++) {
      const particle = this.add.circle(x, y, 5, colorNum);
      const angle = (i / 8) * Math.PI * 2;
      
      this.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * 50,
        y: y + Math.sin(angle) * 50,
        alpha: 0,
        scale: 0,
        duration: 400,
        ease: 'Power2',
        onComplete: () => particle.destroy(),
      });
    }
  }

  updatePlayerData(player: PlayerState) {
    this.playerData = player;
    
    if (this.playerCircle) {
      const radius = this.massToRadius(player.mass);
      const circle = this.playerCircle.getData('circle') as Phaser.GameObjects.Arc;
      const glow = this.playerCircle.getData('glow') as Phaser.GameObjects.Arc;
      const massText = this.playerCircle.getData('massText') as Phaser.GameObjects.Text;
      const nameText = this.playerCircle.getData('nameText') as Phaser.GameObjects.Text;
      
      this.tweens.add({
        targets: [circle, glow],
        radius: radius,
        duration: 200,
        ease: 'Power2',
      });
      
      glow.setRadius(radius + 10);
      massText.setText(player.mass.toString());
      massText.setFontSize(Math.max(14, radius / 2));
      nameText.setY(-radius - 15);
    }
  }

  updatePlayers(players: PlayerState[]) {
    this.allPlayers = players;
    if (!this.playerData) return;
    
    players.forEach(player => {
      if (player.id === this.playerData.id) return;
      
      if (player.isEliminated) {
        const container = this.otherPlayers.get(player.id);
        if (container) {
          container.destroy();
          this.otherPlayers.delete(player.id);
        }
        return;
      }
      
      let container = this.otherPlayers.get(player.id);
      if (!container) {
        this.addOtherPlayer(player);
        return;
      }
      
      this.tweens.add({
        targets: container,
        x: player.x,
        y: player.y,
        duration: 100,
        ease: 'Linear',
      });
      
      const radius = this.massToRadius(player.mass);
      const circle = container.getData('circle') as Phaser.GameObjects.Arc;
      const massText = container.getData('massText') as Phaser.GameObjects.Text;
      
      circle.setRadius(radius);
      massText.setText(player.mass.toString());
    });
  }

  updateConsumables(consumables: ConsumableObject[]) {
    this.allConsumables = consumables;
    
    consumables.forEach(obj => {
      if (obj.consumed) {
        const container = this.consumableObjects.get(obj.id);
        if (container) {
          container.destroy();
          this.consumableObjects.delete(obj.id);
        }
        return;
      }
      
      if (!this.consumableObjects.has(obj.id)) {
        this.addConsumable(obj);
      }
    });
  }
}

export function GameCanvas({
  player,
  players,
  consumables,
  onPlayerMove,
  onConsumeObject,
  onEliminatePlayer,
}: GameCanvasProps) {
  const gameRef = useRef<Phaser.Game | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<MainScene | null>(null);
  const initializedRef = useRef(false);
  
  const callbacksRef = useRef({
    onPlayerMove,
    onConsumeObject,
    onEliminatePlayer,
  });
  
  const dataRef = useRef({
    player,
    players,
    consumables,
  });

  callbacksRef.current = {
    onPlayerMove,
    onConsumeObject,
    onEliminatePlayer,
  };
  
  dataRef.current = {
    player,
    players,
    consumables,
  };

  useEffect(() => {
    if (!containerRef.current || gameRef.current || initializedRef.current) return;
    initializedRef.current = true;

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: '#1a1a2e',
      physics: {
        default: 'arcade',
        arcade: {
          debug: false,
        },
      },
      scene: [MainScene],
    };

    gameRef.current = new Phaser.Game(config);

    const waitForScene = () => {
      const scene = gameRef.current?.scene.getScene('MainScene') as MainScene;
      if (scene && scene.scene.isActive()) {
        scene.scene.restart({
          player: dataRef.current.player,
          players: dataRef.current.players,
          consumables: dataRef.current.consumables,
          onPlayerMove: (x: number, y: number) => callbacksRef.current.onPlayerMove(x, y),
          onConsumeObject: (id: string, val: number) => callbacksRef.current.onConsumeObject(id, val),
          onEliminatePlayer: (id: string) => callbacksRef.current.onEliminatePlayer(id),
        });
        setTimeout(() => {
          sceneRef.current = gameRef.current?.scene.getScene('MainScene') as MainScene;
        }, 100);
      } else if (scene) {
        scene.scene.start('MainScene', {
          player: dataRef.current.player,
          players: dataRef.current.players,
          consumables: dataRef.current.consumables,
          onPlayerMove: (x: number, y: number) => callbacksRef.current.onPlayerMove(x, y),
          onConsumeObject: (id: string, val: number) => callbacksRef.current.onConsumeObject(id, val),
          onEliminatePlayer: (id: string) => callbacksRef.current.onEliminatePlayer(id),
        });
        sceneRef.current = scene;
      } else {
        setTimeout(waitForScene, 50);
      }
    };

    setTimeout(waitForScene, 100);

    const handleResize = () => {
      if (gameRef.current) {
        gameRef.current.scale.resize(window.innerWidth, window.innerHeight);
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
      initializedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (sceneRef.current && player) {
      sceneRef.current.updatePlayerData(player);
    }
  }, [player]);

  useEffect(() => {
    if (sceneRef.current && players) {
      sceneRef.current.updatePlayers(players);
    }
  }, [players]);

  useEffect(() => {
    if (sceneRef.current && consumables) {
      sceneRef.current.updateConsumables(consumables);
    }
  }, [consumables]);

  return (
    <div 
      ref={containerRef} 
      className="fixed inset-0 z-10"
      data-testid="game-canvas"
    />
  );
}
