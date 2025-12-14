import { useEffect, useRef } from "react";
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

const HOLE_IO_COLORS = {
  background: 0xE8F4E8,
  gridLine: 0xD0E8D0,
  shadowColor: 0x000000,
  border: 0x4A90D9,
  grass: 0xA8D5A8,
};

const PLAYER_COLORS: Record<string, { main: number; dark: number; light: number }> = {
  '#0052FF': { main: 0x0052FF, dark: 0x003ACC, light: 0x3381FF },
  '#0BC5EA': { main: 0x0BC5EA, dark: 0x089BB8, light: 0x4DD7F0 },
  '#3b82f6': { main: 0x3b82f6, dark: 0x2563eb, light: 0x60a5fa },
  '#ef4444': { main: 0xef4444, dark: 0xdc2626, light: 0xf87171 },
  '#22c55e': { main: 0x22c55e, dark: 0x16a34a, light: 0x4ade80 },
  '#f59e0b': { main: 0xf59e0b, dark: 0xd97706, light: 0xfbbf24 },
  '#8b5cf6': { main: 0x8b5cf6, dark: 0x7c3aed, light: 0xa78bfa },
  '#ec4899': { main: 0xec4899, dark: 0xdb2777, light: 0xf472b6 },
  '#06b6d4': { main: 0x06b6d4, dark: 0x0891b2, light: 0x22d3ee },
  '#f97316': { main: 0xf97316, dark: 0xea580c, light: 0xfb923c },
};

const OBJECT_TYPES = {
  dust: { 
    colors: [0x7EC8E3, 0x9FD5D1, 0xB4E4C7, 0xF9DC5C],
    shapes: ['circle', 'diamond'],
    shadowOffset: 2,
  },
  trash: { 
    colors: [0x5D8AA8, 0x6B8E4E, 0x9A7B4F, 0x8E7CC3],
    shapes: ['square', 'hexagon', 'circle'],
    shadowOffset: 3,
  },
  tree: { 
    colors: [0x2E7D32, 0x388E3C, 0x43A047, 0x4CAF50],
    shapes: ['tree', 'building', 'star'],
    shadowOffset: 5,
  },
};

const VALUE_TIERS = {
  small: { minMass: 0 },
  medium: { minMass: 20 },
  large: { minMass: 60 },
  epic: { minMass: 120 },
};

function getValueTier(value: number): 'small' | 'medium' | 'large' | 'epic' {
  if (value >= 35) return 'epic';
  if (value >= 20) return 'large';
  if (value >= 10) return 'medium';
  return 'small';
}

const LEVEL_THRESHOLDS = [100, 150, 200, 300, 450, 600, 800, 1000];

class MainScene extends Phaser.Scene {
  private playerCircle!: Phaser.GameObjects.Container;
  private otherPlayers: Map<string, Phaser.GameObjects.Container> = new Map();
  private consumableObjects: Map<string, Phaser.GameObjects.Container> = new Map();
  private consumableTweens: Map<string, Phaser.Tweens.Tween> = new Map();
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
  private lastLevel: number = 0;
  private levelUpText: Phaser.GameObjects.Text | null = null;
  private isTouching: boolean = false;
  private isMobile: boolean = false;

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
    this.cameras.main.setBackgroundColor(HOLE_IO_COLORS.background);
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    
    this.events.once('shutdown', this.shutdown, this);
    this.events.once('destroy', this.shutdown, this);
    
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

    this.isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    
    this.input.on('pointerdown', this.handlePointerDown, this);
    this.input.on('pointermove', this.handlePointerMove, this);
    this.input.on('pointerup', this.handlePointerUp, this);
    this.input.on('pointerupoutside', this.handlePointerUp, this);

    this.input.keyboard?.on('keydown', this.handleKeyDown, this);
  }

  private handlePointerDown(pointer: Phaser.Input.Pointer) {
    this.isTouching = true;
    const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.targetX = Phaser.Math.Clamp(worldPoint.x, 0, WORLD_WIDTH);
    this.targetY = Phaser.Math.Clamp(worldPoint.y, 0, WORLD_HEIGHT);
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer) {
    if (this.isMobile && !this.isTouching) return;
    const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.targetX = Phaser.Math.Clamp(worldPoint.x, 0, WORLD_WIDTH);
    this.targetY = Phaser.Math.Clamp(worldPoint.y, 0, WORLD_HEIGHT);
  }

  private handlePointerUp() {
    this.isTouching = false;
  }

  private handleKeyDown(event: KeyboardEvent) {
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
  }

  private drawBackground() {
    const decorGraphics = this.add.graphics();
    
    for (let i = 0; i < 100; i++) {
      const x = Math.random() * WORLD_WIDTH;
      const y = Math.random() * WORLD_HEIGHT;
      const size = 4 + Math.random() * 8;
      const alpha = 0.15 + Math.random() * 0.15;
      
      const colors = [0xA8D5A8, 0x98C798, 0xB8E0B8];
      const color = colors[Math.floor(Math.random() * colors.length)];
      
      decorGraphics.fillStyle(color, alpha);
      decorGraphics.fillCircle(x, y, size);
    }
    
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * WORLD_WIDTH;
      const y = Math.random() * WORLD_HEIGHT;
      const w = 20 + Math.random() * 40;
      const h = 2 + Math.random() * 4;
      
      decorGraphics.fillStyle(HOLE_IO_COLORS.grass, 0.2);
      decorGraphics.fillEllipse(x, y, w, h);
    }
  }

  private drawGrid() {
    const graphics = this.add.graphics();
    graphics.lineStyle(1, HOLE_IO_COLORS.gridLine, 0.5);
    
    const gridSize = 80;
    for (let x = 0; x <= WORLD_WIDTH; x += gridSize) {
      graphics.lineBetween(x, 0, x, WORLD_HEIGHT);
    }
    for (let y = 0; y <= WORLD_HEIGHT; y += gridSize) {
      graphics.lineBetween(0, y, WORLD_WIDTH, y);
    }

    const borderGraphics = this.add.graphics();
    
    borderGraphics.fillStyle(0x3A7CA5, 0.3);
    borderGraphics.fillRect(-20, -20, WORLD_WIDTH + 40, 20);
    borderGraphics.fillRect(-20, WORLD_HEIGHT, WORLD_WIDTH + 40, 20);
    borderGraphics.fillRect(-20, 0, 20, WORLD_HEIGHT);
    borderGraphics.fillRect(WORLD_WIDTH, 0, 20, WORLD_HEIGHT);
    
    borderGraphics.lineStyle(4, HOLE_IO_COLORS.border, 0.8);
    borderGraphics.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }
  
  private calculateZoom(): number {
    if (!this.playerData) return 1.8;
    const mass = this.playerData.mass;
    const minZoom = 0.5;
    const maxZoom = 1.8;
    const zoomFactor = Math.max(minZoom, maxZoom - (mass / 600));
    return Phaser.Math.Clamp(zoomFactor, minZoom, maxZoom);
  }

  private updateCameraZoom() {
    this.targetZoom = this.calculateZoom();
    this.currentZoom = Phaser.Math.Linear(this.currentZoom, this.targetZoom, 0.02);
    this.cameras.main.setZoom(this.currentZoom);
  }

  private getPlayerLevel(mass: number): number {
    for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
      if (mass >= LEVEL_THRESHOLDS[i]) return i + 2;
    }
    return 1;
  }

  private showLevelUp(level: number) {
    if (this.levelUpText) {
      this.levelUpText.destroy();
    }
    
    const x = this.playerData?.x || WORLD_WIDTH / 2;
    const y = (this.playerData?.y || WORLD_HEIGHT / 2) - 80;
    
    this.levelUpText = this.add.text(x, y, `LEVEL ${level}!`, {
      fontSize: '32px',
      fontFamily: 'Poppins, sans-serif',
      color: '#FFD700',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 4,
    });
    this.levelUpText.setOrigin(0.5, 0.5);
    this.levelUpText.setDepth(1000);
    
    this.tweens.add({
      targets: this.levelUpText,
      y: y - 60,
      alpha: 0,
      scale: 1.5,
      duration: 1500,
      ease: 'Power2',
      onComplete: () => {
        if (this.levelUpText) {
          this.levelUpText.destroy();
          this.levelUpText = null;
        }
      }
    });
    
    this.createLevelUpParticles(x, y + 40);
  }

  private createLevelUpParticles(x: number, y: number) {
    const colors = [0xFFD700, 0xFFA500, 0xFFFF00, 0xFFFFFF];
    
    for (let i = 0; i < 20; i++) {
      const color = colors[Math.floor(Math.random() * colors.length)];
      const particle = this.add.graphics();
      const size = 4 + Math.random() * 6;
      
      particle.fillStyle(color, 1);
      
      if (Math.random() > 0.5) {
        this.drawStarShape(particle, 0, 0, 5, size, size / 2);
      } else {
        particle.fillCircle(0, 0, size);
      }
      
      particle.setPosition(x, y);
      particle.setDepth(999);
      
      const angle = (Math.PI * 2 / 20) * i + Math.random() * 0.5;
      const distance = 60 + Math.random() * 80;
      
      this.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance - 30,
        alpha: 0,
        scale: 0,
        duration: 800 + Math.random() * 400,
        ease: 'Power2',
        onComplete: () => particle.destroy(),
      });
    }
  }

  private createPlayerCircle() {
    if (!this.playerData) return;
    const radius = this.massToRadius(this.playerData.mass);
    const colorSet = PLAYER_COLORS[this.playerData.color] || { main: 0x3b82f6, dark: 0x2563eb, light: 0x60a5fa };
    
    const container = this.add.container(this.playerData.x, this.playerData.y);
    container.setDepth(100);
    
    const shadow = this.add.ellipse(4, 6, radius * 2, radius * 1.2, 0x000000, 0.25);
    container.add(shadow);
    
    const mainCircle = this.add.graphics();
    this.drawGradientCircle(mainCircle, 0, 0, radius, colorSet);
    container.add(mainCircle);
    
    const highlight = this.add.ellipse(-radius * 0.25, -radius * 0.25, radius * 0.5, radius * 0.35, 0xFFFFFF, 0.3);
    container.add(highlight);
    
    const level = this.getPlayerLevel(this.playerData.mass);
    this.lastLevel = level;
    
    const text = this.add.text(0, 0, this.playerData.mass.toString(), {
      fontSize: `${Math.max(14, radius / 2)}px`,
      fontFamily: 'Poppins, sans-serif',
      color: '#ffffff',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 2,
    });
    text.setOrigin(0.5, 0.5);
    container.add(text);
    
    const nameTag = this.add.graphics();
    const name = this.playerData.name || 'You';
    const nameWidth = name.length * 8 + 16;
    nameTag.fillStyle(0x000000, 0.6);
    nameTag.fillRoundedRect(-nameWidth / 2, -radius - 30, nameWidth, 20, 6);
    container.add(nameTag);
    
    const nameText = this.add.text(0, -radius - 20, name, {
      fontSize: '12px',
      fontFamily: 'Inter, sans-serif',
      color: '#ffffff',
      fontStyle: 'bold',
    });
    nameText.setOrigin(0.5, 0.5);
    container.add(nameText);
    
    container.setData('mainCircle', mainCircle);
    container.setData('shadow', shadow);
    container.setData('highlight', highlight);
    container.setData('massText', text);
    container.setData('nameText', nameText);
    container.setData('nameTag', nameTag);
    container.setData('colorSet', colorSet);
    container.setData('radius', radius);
    
    this.playerCircle = container;
  }

  private drawGradientCircle(graphics: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, colorSet: { main: number; dark: number; light: number }) {
    graphics.clear();
    
    graphics.fillStyle(colorSet.dark, 1);
    graphics.fillCircle(x, y, radius);
    
    graphics.fillStyle(colorSet.main, 1);
    graphics.fillCircle(x - 1, y - 1, radius - 2);
    
    graphics.fillStyle(colorSet.light, 0.4);
    graphics.fillCircle(x - radius * 0.2, y - radius * 0.2, radius * 0.6);
    
    graphics.lineStyle(2, 0xFFFFFF, 0.3);
    graphics.strokeCircle(x, y, radius);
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
    const colorSet = PLAYER_COLORS[player.color] || { main: 0xef4444, dark: 0xdc2626, light: 0xf87171 };
    
    const container = this.add.container(player.x, player.y);
    container.setDepth(50);
    
    const shadow = this.add.ellipse(3, 5, radius * 2, radius * 1.2, 0x000000, 0.2);
    container.add(shadow);
    
    const mainCircle = this.add.graphics();
    this.drawGradientCircle(mainCircle, 0, 0, radius, colorSet);
    container.add(mainCircle);
    
    const text = this.add.text(0, 0, player.mass.toString(), {
      fontSize: `${Math.max(12, radius / 2)}px`,
      fontFamily: 'Poppins, sans-serif',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 1,
    });
    text.setOrigin(0.5, 0.5);
    container.add(text);
    
    const nameText = this.add.text(0, -radius - 14, player.name, {
      fontSize: '11px',
      fontFamily: 'Inter, sans-serif',
      color: '#ffffff',
      backgroundColor: '#00000099',
      padding: { x: 4, y: 2 },
    });
    nameText.setOrigin(0.5, 1);
    container.add(nameText);
    
    container.setData('mainCircle', mainCircle);
    container.setData('shadow', shadow);
    container.setData('massText', text);
    container.setData('nameText', nameText);
    container.setData('playerId', player.id);
    container.setData('colorSet', colorSet);
    container.setData('radius', radius);
    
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
    
    const typeConfig = OBJECT_TYPES[obj.type as keyof typeof OBJECT_TYPES] || OBJECT_TYPES.dust;
    const color = typeConfig.colors[Math.floor(Math.random() * typeConfig.colors.length)];
    const shape = typeConfig.shapes[Math.floor(Math.random() * typeConfig.shapes.length)];
    
    let size: number;
    let depthOffset: number;
    
    if (obj.value >= 35) {
      size = 35 + Math.random() * 20;
      depthOffset = 30;
    } else if (obj.value >= 20) {
      size = 22 + Math.random() * 12;
      depthOffset = 20;
    } else if (obj.value >= 10) {
      size = 12 + Math.random() * 8;
      depthOffset = 10;
    } else {
      size = 6 + Math.random() * 5;
      depthOffset = 5;
    }
    
    container.setDepth(depthOffset);
    
    const shadowGraphics = this.add.graphics();
    shadowGraphics.fillStyle(0x000000, 0.2);
    this.drawShape(shadowGraphics, typeConfig.shadowOffset, typeConfig.shadowOffset + 2, size * 0.9, shape, true);
    container.add(shadowGraphics);
    
    const mainGraphics = this.add.graphics();
    const darkerColor = Phaser.Display.Color.ValueToColor(color).darken(20).color;
    mainGraphics.fillStyle(darkerColor, 1);
    this.drawShape(mainGraphics, 1, 1, size, shape, false);
    mainGraphics.fillStyle(color, 1);
    this.drawShape(mainGraphics, 0, 0, size, shape, false);
    
    if (obj.value >= 20) {
      mainGraphics.fillStyle(0xFFFFFF, 0.3);
      this.drawShape(mainGraphics, -size * 0.15, -size * 0.15, size * 0.4, 'circle', false);
    }
    
    container.add(mainGraphics);
    
    container.setData('objectId', obj.id);
    container.setData('value', obj.value);
    container.setData('type', obj.type);
    container.setData('size', size);
    container.setData('color', color);
    
    if (obj.value >= 20) {
      const bobAmount = obj.value >= 35 ? 4 : 2;
      const bobTween = this.tweens.add({
        targets: container,
        y: obj.y - bobAmount,
        duration: 800 + Math.random() * 400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.consumableTweens.set(obj.id, bobTween);
    }
    
    this.consumableObjects.set(obj.id, container);
  }

  private drawShape(graphics: Phaser.GameObjects.Graphics, x: number, y: number, size: number, shape: string, isShadow: boolean) {
    const s = isShadow ? size * 0.9 : size;
    
    switch (shape) {
      case 'circle':
        graphics.fillCircle(x, y, s);
        break;
      case 'square':
        graphics.fillRoundedRect(x - s, y - s, s * 2, s * 2, 4);
        break;
      case 'diamond':
        graphics.beginPath();
        graphics.moveTo(x, y - s);
        graphics.lineTo(x + s, y);
        graphics.lineTo(x, y + s);
        graphics.lineTo(x - s, y);
        graphics.closePath();
        graphics.fillPath();
        break;
      case 'hexagon':
        graphics.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 3) * i - Math.PI / 6;
          const px = x + Math.cos(angle) * s;
          const py = y + Math.sin(angle) * s;
          if (i === 0) graphics.moveTo(px, py);
          else graphics.lineTo(px, py);
        }
        graphics.closePath();
        graphics.fillPath();
        break;
      case 'tree':
        graphics.fillTriangle(x, y - s * 1.2, x - s, y + s * 0.4, x + s, y + s * 0.4);
        graphics.fillRect(x - s * 0.2, y + s * 0.4, s * 0.4, s * 0.6);
        break;
      case 'building':
        graphics.fillRect(x - s * 0.8, y - s, s * 1.6, s * 2);
        if (!isShadow) {
          graphics.fillStyle(0xFFFFFF, 0.4);
          for (let row = 0; row < 3; row++) {
            for (let col = 0; col < 2; col++) {
              graphics.fillRect(
                x - s * 0.6 + col * s * 0.7, 
                y - s * 0.8 + row * s * 0.5, 
                s * 0.35, 
                s * 0.3
              );
            }
          }
        }
        break;
      case 'star':
        this.drawStar(graphics, x, y, 5, s, s * 0.5);
        break;
      default:
        graphics.fillCircle(x, y, s);
    }
  }

  private drawStar(graphics: Phaser.GameObjects.Graphics, x: number, y: number, points: number, outerRadius: number, innerRadius: number) {
    graphics.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const radius = i % 2 === 0 ? outerRadius : innerRadius;
      const angle = (Math.PI / points) * i - Math.PI / 2;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (i === 0) graphics.moveTo(px, py);
      else graphics.lineTo(px, py);
    }
    graphics.closePath();
    graphics.fillPath();
  }

  private drawStarShape(graphics: Phaser.GameObjects.Graphics, x: number, y: number, points: number, outerRadius: number, innerRadius: number) {
    graphics.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const radius = i % 2 === 0 ? outerRadius : innerRadius;
      const angle = (Math.PI / points) * i - Math.PI / 2;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (i === 0) graphics.moveTo(px, py);
      else graphics.lineTo(px, py);
    }
    graphics.closePath();
    graphics.fillPath();
  }

  private massToRadius(mass: number): number {
    return Math.max(22, Math.sqrt(mass) * 3.2);
  }

  update() {
    if (!this.playerCircle || !this.playerData || this.playerData.isEliminated) return;

    this.updateCameraZoom();
    
    const currentLevel = this.getPlayerLevel(this.playerData.mass);
    if (currentLevel > this.lastLevel) {
      this.showLevelUp(currentLevel);
      this.lastLevel = currentLevel;
    }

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
      
      const objSize = (container.getData('size') as number) || 10;
      const value = container.getData('value') as number;
      
      const tier = getValueTier(value);
      const minMassRequired = VALUE_TIERS[tier].minMass;
      if (this.playerData.mass < minMassRequired) return;
      
      if (distance < playerRadius - objSize / 2) {
        const color = container.getData('color') as number;
        
        this.createAbsorbEffect(container.x, container.y, color, objSize);
        
        const bobTween = this.consumableTweens.get(objectId);
        if (bobTween) {
          bobTween.stop();
          this.consumableTweens.delete(objectId);
        }
        
        this.tweens.add({
          targets: container,
          x: this.playerData.x,
          y: this.playerData.y,
          scale: 0,
          alpha: 0,
          duration: 100,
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

  private createAbsorbEffect(x: number, y: number, color: number, size: number) {
    const particleCount = Math.min(8, Math.max(3, Math.floor(size / 5)));
    
    for (let i = 0; i < particleCount; i++) {
      const particle = this.add.graphics();
      particle.fillStyle(color, 0.8);
      particle.fillCircle(0, 0, 3 + Math.random() * 3);
      particle.setPosition(x + (Math.random() - 0.5) * size, y + (Math.random() - 0.5) * size);
      particle.setDepth(200);
      
      this.tweens.add({
        targets: particle,
        x: this.playerData.x,
        y: this.playerData.y,
        alpha: 0,
        scale: 0.5,
        duration: 200 + Math.random() * 100,
        ease: 'Power2',
        onComplete: () => particle.destroy(),
      });
    }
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
            x: this.playerData.x,
            y: this.playerData.y,
            scale: 0,
            alpha: 0,
            duration: 250,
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
    const colorSet = PLAYER_COLORS[color] || { main: 0xef4444, dark: 0xdc2626, light: 0xf87171 };
    
    for (let i = 0; i < 16; i++) {
      const particleColor = [colorSet.main, colorSet.light, 0xFFFFFF][Math.floor(Math.random() * 3)];
      const particle = this.add.graphics();
      const size = 4 + Math.random() * 8;
      
      particle.fillStyle(particleColor, 1);
      if (Math.random() > 0.5) {
        particle.fillCircle(0, 0, size);
      } else {
        this.drawStarShape(particle, 0, 0, 4, size, size / 2);
      }
      
      particle.setPosition(x, y);
      particle.setDepth(300);
      
      const angle = (i / 16) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 40 + Math.random() * 60;
      
      this.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0,
        rotation: Math.random() * Math.PI,
        duration: 400 + Math.random() * 200,
        ease: 'Power2',
        onComplete: () => particle.destroy(),
      });
    }
    
    const flash = this.add.circle(x, y, 50, 0xFFFFFF, 0.6);
    flash.setDepth(299);
    
    this.tweens.add({
      targets: flash,
      scale: 2,
      alpha: 0,
      duration: 300,
      ease: 'Power2',
      onComplete: () => flash.destroy(),
    });
  }

  updatePlayerData(player: PlayerState) {
    this.playerData = player;
    
    if (this.playerCircle) {
      const radius = this.massToRadius(player.mass);
      const oldRadius = this.playerCircle.getData('radius') as number || radius;
      const colorSet = this.playerCircle.getData('colorSet') as { main: number; dark: number; light: number };
      
      const mainCircle = this.playerCircle.getData('mainCircle') as Phaser.GameObjects.Graphics;
      const shadow = this.playerCircle.getData('shadow') as Phaser.GameObjects.Ellipse;
      const highlight = this.playerCircle.getData('highlight') as Phaser.GameObjects.Ellipse;
      const massText = this.playerCircle.getData('massText') as Phaser.GameObjects.Text;
      const nameText = this.playerCircle.getData('nameText') as Phaser.GameObjects.Text;
      const nameTag = this.playerCircle.getData('nameTag') as Phaser.GameObjects.Graphics;
      
      if (radius !== oldRadius) {
        this.drawGradientCircle(mainCircle, 0, 0, radius, colorSet);
        
        shadow.setSize(radius * 2, radius * 1.2);
        highlight.setPosition(-radius * 0.25, -radius * 0.25);
        highlight.setSize(radius * 0.5, radius * 0.35);
        
        const name = player.name || 'You';
        const nameWidth = name.length * 8 + 16;
        nameTag.clear();
        nameTag.fillStyle(0x000000, 0.6);
        nameTag.fillRoundedRect(-nameWidth / 2, -radius - 30, nameWidth, 20, 6);
        
        nameText.setY(-radius - 20);
        
        this.playerCircle.setData('radius', radius);
        
        if (radius > oldRadius) {
          this.tweens.add({
            targets: this.playerCircle,
            scaleX: 1.1,
            scaleY: 1.1,
            duration: 100,
            yoyo: true,
            ease: 'Power2',
          });
        }
      }
      
      massText.setText(player.mass.toString());
      massText.setFontSize(Math.max(14, radius / 2));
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
      const colorSet = container.getData('colorSet') as { main: number; dark: number; light: number };
      const mainCircle = container.getData('mainCircle') as Phaser.GameObjects.Graphics;
      const shadow = container.getData('shadow') as Phaser.GameObjects.Ellipse;
      const massText = container.getData('massText') as Phaser.GameObjects.Text;
      
      this.drawGradientCircle(mainCircle, 0, 0, radius, colorSet);
      shadow.setSize(radius * 2, radius * 1.2);
      massText.setText(player.mass.toString());
    });
  }

  updateConsumables(consumables: ConsumableObject[]) {
    this.allConsumables = consumables;
    
    consumables.forEach(obj => {
      if (obj.consumed) {
        const bobTween = this.consumableTweens.get(obj.id);
        if (bobTween) {
          bobTween.stop();
          this.consumableTweens.delete(obj.id);
        }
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

  shutdown() {
    this.tweens.killAll();
    
    this.consumableTweens.forEach(tween => {
      if (tween && tween.isPlaying()) {
        tween.stop();
      }
    });
    this.consumableTweens.clear();
    
    this.consumableObjects.forEach(container => container.destroy());
    this.consumableObjects.clear();
    
    this.otherPlayers.forEach(container => container.destroy());
    this.otherPlayers.clear();
    
    if (this.playerCircle) {
      this.playerCircle.destroy();
    }
    
    if (this.levelUpText) {
      this.levelUpText.destroy();
      this.levelUpText = null;
    }
    
    this.input.off('pointerdown', this.handlePointerDown, this);
    this.input.off('pointermove', this.handlePointerMove, this);
    this.input.off('pointerup', this.handlePointerUp, this);
    this.input.off('pointerupoutside', this.handlePointerUp, this);
    this.input.keyboard?.off('keydown', this.handleKeyDown, this);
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
      backgroundColor: '#E8F4E8',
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
