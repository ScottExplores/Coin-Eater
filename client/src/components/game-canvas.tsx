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

const WORLD_WIDTH = 2000;
const WORLD_HEIGHT = 2000;
const PLAYER_COLORS: Record<string, number> = {
  '#3b82f6': 0x3b82f6,
  '#ef4444': 0xef4444,
  '#22c55e': 0x22c55e,
  '#f59e0b': 0xf59e0b,
  '#8b5cf6': 0x8b5cf6,
  '#ec4899': 0xec4899,
  '#06b6d4': 0x06b6d4,
  '#f97316': 0xf97316,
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
    this.cameras.main.setBackgroundColor(0x1a1a2e);
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    
    this.drawGrid();
    this.createConsumables();
    this.createOtherPlayers();
    this.createPlayerCircle();
    
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    if (this.playerCircle) {
      this.cameras.main.startFollow(this.playerCircle, true, 0.1, 0.1);
    }
    this.cameras.main.setZoom(1);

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

  private drawGrid() {
    const graphics = this.add.graphics();
    graphics.lineStyle(1, 0x2a2a4a, 0.3);
    
    const gridSize = 50;
    for (let x = 0; x <= WORLD_WIDTH; x += gridSize) {
      graphics.lineBetween(x, 0, x, WORLD_HEIGHT);
    }
    for (let y = 0; y <= WORLD_HEIGHT; y += gridSize) {
      graphics.lineBetween(0, y, WORLD_WIDTH, y);
    }

    const borderGraphics = this.add.graphics();
    borderGraphics.lineStyle(4, 0x6366f1, 1);
    borderGraphics.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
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
    
    let graphics: Phaser.GameObjects.Graphics | Phaser.GameObjects.Circle;
    
    switch (obj.type) {
      case 'dust':
        graphics = this.add.circle(0, 0, 8, 0x94a3b8, 0.6);
        break;
      case 'trash':
        graphics = this.add.circle(0, 0, 20, 0x78716c);
        (graphics as Phaser.GameObjects.Circle).setStrokeStyle(2, 0x57534e);
        break;
      case 'tree':
        graphics = this.add.circle(0, 0, 30, 0x22c55e);
        (graphics as Phaser.GameObjects.Circle).setStrokeStyle(3, 0x16a34a);
        break;
      default:
        graphics = this.add.circle(0, 0, 10, 0x94a3b8);
    }
    
    container.add(graphics);
    container.setData('objectId', obj.id);
    container.setData('value', obj.value);
    container.setData('type', obj.type);
    
    this.tweens.add({
      targets: container,
      scaleX: 1.1,
      scaleY: 1.1,
      duration: 500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    
    this.consumableObjects.set(obj.id, container);
  }

  private massToRadius(mass: number): number {
    return Math.max(20, Math.sqrt(mass) * 3);
  }

  update() {
    if (!this.playerCircle || !this.playerData || this.playerData.isEliminated) return;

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
      
      const objType = container.getData('type') as string;
      const objRadius = objType === 'dust' ? 8 : objType === 'trash' ? 20 : 30;
      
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
      const circle = this.playerCircle.getData('circle') as Phaser.GameObjects.Circle;
      const glow = this.playerCircle.getData('glow') as Phaser.GameObjects.Circle;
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
      const circle = container.getData('circle') as Phaser.GameObjects.Circle;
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

  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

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
      scene: MainScene,
    };

    gameRef.current = new Phaser.Game(config);

    gameRef.current.events.once('ready', () => {
      const scene = gameRef.current?.scene.getScene('MainScene') as MainScene;
      if (scene) {
        scene.scene.restart({
          player,
          players,
          consumables,
          onPlayerMove,
          onConsumeObject,
          onEliminatePlayer,
        });
        sceneRef.current = scene;
      }
    });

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
    };
  }, []);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.updatePlayerData(player);
    }
  }, [player]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.updatePlayers(players);
    }
  }, [players]);

  useEffect(() => {
    if (sceneRef.current) {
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
